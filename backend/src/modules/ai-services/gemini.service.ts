/**
 * Gemini AI Service
 * Integration with Google Gemini for image generation
 */

import sharp from 'sharp'
import { logger } from '../../utils/logger.js'
import type {
  ImageGenerationRequest,
  ImageGenerationResult,
  AIProvider,
  LogoCompositingOptions,
  LogoPlacement,
} from './ai.types.js'

// Gemini API configuration
const GEMINI_API_URL = 'https://generativelanguage.googleapis.com/v1beta'
const GEMINI_IMAGE_MODEL = 'imagen-4.0-generate-001'

// Pricing per image (in USD)
const GEMINI_IMAGE_COST = 0.04 // $0.04 per image for Imagen 4

interface GeminiImageResponse {
  // Imagen 4 response format
  generatedImages?: Array<{
    image: {
      imageBytes: string
    }
  }>
  // Legacy format fallback
  predictions?: Array<{
    bytesBase64Encoded: string
    mimeType: string
  }>
}

/**
 * Generate images using Google Gemini Imagen
 */
export async function generateImages(request: ImageGenerationRequest): Promise<ImageGenerationResult> {
  const apiKey = process.env.GEMINI_API_KEY

  if (!apiKey) {
    throw new Error('GEMINI_API_KEY environment variable is not set')
  }

  const numberOfImages = request.numberOfImages || 1

  // Build the enhanced prompt
  let enhancedPrompt = request.prompt

  if (request.style) {
    enhancedPrompt = `${request.style} style: ${enhancedPrompt}`
  }

  // Calculate dimensions based on aspect ratio
  let width = request.width || 1024
  let height = request.height || 1024

  if (request.aspectRatio) {
    switch (request.aspectRatio) {
      case '16:9':
        width = 1024
        height = 576
        break
      case '9:16':
        width = 576
        height = 1024
        break
      case '4:3':
        width = 1024
        height = 768
        break
      case '3:4':
        width = 768
        height = 1024
        break
      default:
        width = 1024
        height = 1024
    }
  }

  const requestBody = {
    instances: [
      {
        prompt: enhancedPrompt,
      },
    ],
    parameters: {
      sampleCount: numberOfImages,
      aspectRatio: request.aspectRatio || '1:1',
      negativePrompt: request.negativePrompt,
      seed: request.seed,
    },
  }

  try {
    logger.info({ prompt: enhancedPrompt.slice(0, 100), numberOfImages }, 'Generating images with Gemini Imagen 4')

    const response = await fetch(`${GEMINI_API_URL}/models/${GEMINI_IMAGE_MODEL}:predict`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify(requestBody),
    })

    if (!response.ok) {
      const errorText = await response.text()
      logger.error({ status: response.status, error: errorText }, 'Gemini API error')
      throw new Error(`Gemini API error: ${response.status} - ${errorText}`)
    }

    const data = (await response.json()) as GeminiImageResponse

    // Handle both Imagen 4 format and legacy format
    let images
    if (data.generatedImages) {
      // Imagen 4 format
      images = data.generatedImages.map((item, index) => ({
        url: `data:image/png;base64,${item.image.imageBytes}`,
        width,
        height,
        seed: request.seed ? request.seed + index : undefined,
      }))
    } else if (data.predictions) {
      // Legacy format fallback
      images = data.predictions.map((prediction, index) => ({
        url: `data:${prediction.mimeType};base64,${prediction.bytesBase64Encoded}`,
        width,
        height,
        seed: request.seed ? request.seed + index : undefined,
      }))
    } else {
      throw new Error('Unexpected response format from Gemini API')
    }

    // Apply logo compositing if requested
    if (request.logoCompositing && request.logoCompositing.placement !== 'none') {
      logger.info({ placement: request.logoCompositing.placement }, 'Applying logo compositing to generated images')
      const compositedImages = await Promise.all(
        images.map(async (img) => ({
          ...img,
          url: await compositeLogoOnImage(img.url, request.logoCompositing!),
        }))
      )
      images = compositedImages
    }

    const cost = numberOfImages * GEMINI_IMAGE_COST

    logger.info({ imageCount: images.length, cost }, 'Images generated successfully')

    return {
      images,
      promptUsed: enhancedPrompt,
      model: GEMINI_IMAGE_MODEL,
      provider: 'gemini' as AIProvider,
      cost,
    }
  } catch (error) {
    logger.error({ error }, 'Failed to generate images with Gemini')
    throw error
  }
}

/**
 * Analyze an image for brand colors using Gemini Vision
 */
export async function analyzeImage(imageUrl: string): Promise<{
  dominantColors: string[]
  description: string
  suggestedUse: string[]
}> {
  const apiKey = process.env.GEMINI_API_KEY

  if (!apiKey) {
    throw new Error('GEMINI_API_KEY environment variable is not set')
  }

  const requestBody = {
    contents: [
      {
        parts: [
          {
            text: `Analyze this image and provide:
1. The dominant colors as hex codes (list up to 5)
2. A brief description of what the image contains
3. Suggested uses for this image in marketing (list 3-5)

Format your response as JSON with keys: dominantColors (array of hex strings), description (string), suggestedUse (array of strings)`,
          },
          {
            inlineData: {
              mimeType: 'image/jpeg',
              data: imageUrl.startsWith('data:') ? imageUrl.split(',')[1] : imageUrl,
            },
          },
        ],
      },
    ],
  }

  try {
    const response = await fetch(`${GEMINI_API_URL}/models/gemini-1.5-flash:generateContent?key=${apiKey}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
    })

    if (!response.ok) {
      const errorText = await response.text()
      throw new Error(`Gemini API error: ${response.status} - ${errorText}`)
    }

    const data = await response.json()
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text || ''

    // Parse JSON from response
    const jsonMatch = text.match(/\{[\s\S]*\}/)
    if (!jsonMatch) {
      throw new Error('Failed to parse analysis response')
    }

    return JSON.parse(jsonMatch[0])
  } catch (error) {
    logger.error({ error }, 'Failed to analyze image with Gemini')
    throw error
  }
}

/**
 * Analyze a logo and extract brand colors
 */
export async function analyzeLogo(logoUrl: string): Promise<{
  dominantColors: string[]
  suggestedColors: {
    primary: string
    secondary?: string
    accent?: string
    background?: string
    text?: string
  }
  detectedText?: string
  style?: string
}> {
  const apiKey = process.env.GEMINI_API_KEY

  if (!apiKey) {
    throw new Error('GEMINI_API_KEY environment variable is not set')
  }

  const requestBody = {
    contents: [
      {
        parts: [
          {
            text: `Analyze this logo and provide:
1. The dominant colors as hex codes (list all visible colors)
2. Suggested brand color palette based on the logo:
   - primary: the main brand color
   - secondary: a complementary color
   - accent: a highlight/call-to-action color
   - background: a suitable background color
   - text: a suitable text color
3. Any text detected in the logo
4. The visual style (e.g., minimalist, bold, elegant, playful)

Format your response as JSON with keys: dominantColors (array), suggestedColors (object with primary, secondary, accent, background, text), detectedText (string or null), style (string)`,
          },
          {
            inlineData: {
              mimeType: 'image/png',
              data: logoUrl.startsWith('data:') ? logoUrl.split(',')[1] : logoUrl,
            },
          },
        ],
      },
    ],
  }

  try {
    const response = await fetch(`${GEMINI_API_URL}/models/gemini-1.5-flash:generateContent?key=${apiKey}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
    })

    if (!response.ok) {
      const errorText = await response.text()
      throw new Error(`Gemini API error: ${response.status} - ${errorText}`)
    }

    const data = await response.json()
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text || ''

    // Parse JSON from response
    const jsonMatch = text.match(/\{[\s\S]*\}/)
    if (!jsonMatch) {
      throw new Error('Failed to parse logo analysis response')
    }

    return JSON.parse(jsonMatch[0])
  } catch (error) {
    logger.error({ error }, 'Failed to analyze logo with Gemini')
    throw error
  }
}

// =====================================================
// LOGO COMPOSITING
// =====================================================

/**
 * Fetch image buffer from URL or base64 data URI
 */
async function fetchImageBuffer(imageUrl: string): Promise<Buffer> {
  if (imageUrl.startsWith('data:')) {
    // Handle base64 data URI
    const base64Data = imageUrl.split(',')[1]
    return Buffer.from(base64Data, 'base64')
  } else {
    // Handle URL
    const response = await fetch(imageUrl)
    if (!response.ok) {
      throw new Error(`Failed to fetch image: ${response.status}`)
    }
    const arrayBuffer = await response.arrayBuffer()
    return Buffer.from(arrayBuffer)
  }
}

/**
 * Calculate logo position based on placement option
 */
function calculateLogoPosition(
  placement: LogoPlacement,
  imageWidth: number,
  imageHeight: number,
  logoWidth: number,
  logoHeight: number,
  padding: number
): { left: number; top: number } {
  switch (placement) {
    case 'top-left':
      return { left: padding, top: padding }
    case 'top-right':
      return { left: imageWidth - logoWidth - padding, top: padding }
    case 'bottom-left':
      return { left: padding, top: imageHeight - logoHeight - padding }
    case 'bottom-right':
      return { left: imageWidth - logoWidth - padding, top: imageHeight - logoHeight - padding }
    case 'center':
      return {
        left: Math.floor((imageWidth - logoWidth) / 2),
        top: Math.floor((imageHeight - logoHeight) / 2),
      }
    default:
      return { left: padding, top: padding }
  }
}

/**
 * Composite a logo onto a generated image
 * Returns base64 data URI of the composited image
 */
export async function compositeLogoOnImage(imageDataUri: string, options: LogoCompositingOptions): Promise<string> {
  const { logoUrl, placement, sizePct = 15, padding = 20, opacity = 1 } = options

  // Skip if placement is 'none'
  if (placement === 'none') {
    return imageDataUri
  }

  try {
    logger.info({ placement, sizePct, padding }, 'Compositing logo onto image')

    // Fetch both images
    const [imageBuffer, logoBuffer] = await Promise.all([fetchImageBuffer(imageDataUri), fetchImageBuffer(logoUrl)])

    // Get image metadata
    const imageMetadata = await sharp(imageBuffer).metadata()
    const imageWidth = imageMetadata.width || 1024
    const imageHeight = imageMetadata.height || 1024

    // Calculate target logo width based on percentage of image width
    const targetLogoWidth = Math.floor(imageWidth * (sizePct / 100))

    // Resize logo maintaining aspect ratio
    const resizedLogoBuffer = await sharp(logoBuffer)
      .resize({ width: targetLogoWidth, withoutEnlargement: true })
      .toBuffer()

    // Get resized logo dimensions
    const logoMetadata = await sharp(resizedLogoBuffer).metadata()
    const logoWidth = logoMetadata.width || targetLogoWidth
    const logoHeight = logoMetadata.height || targetLogoWidth

    // Calculate position
    const position = calculateLogoPosition(placement, imageWidth, imageHeight, logoWidth, logoHeight, padding)

    // Apply opacity to logo if needed
    let finalLogoBuffer = resizedLogoBuffer
    if (opacity < 1) {
      // Create a semi-transparent version by manipulating alpha channel
      finalLogoBuffer = await sharp(resizedLogoBuffer)
        .ensureAlpha()
        .composite([
          {
            input: Buffer.from([255, 255, 255, Math.floor(opacity * 255)]),
            raw: { width: 1, height: 1, channels: 4 },
            tile: true,
            blend: 'dest-in',
          },
        ])
        .toBuffer()
    }

    // Composite logo onto image
    const compositedBuffer = await sharp(imageBuffer)
      .composite([
        {
          input: finalLogoBuffer,
          left: position.left,
          top: position.top,
        },
      ])
      .png()
      .toBuffer()

    // Convert back to base64 data URI
    const base64 = compositedBuffer.toString('base64')
    const dataUri = `data:image/png;base64,${base64}`

    logger.info({ placement, logoWidth, logoHeight, position }, 'Logo composited successfully')

    return dataUri
  } catch (error) {
    logger.error({ error }, 'Failed to composite logo onto image')
    // Return original image if compositing fails (graceful degradation)
    return imageDataUri
  }
}
