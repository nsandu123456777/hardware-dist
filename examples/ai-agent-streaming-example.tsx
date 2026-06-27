/**
 * AI Agent Streaming - Usage Examples
 *
 * This file demonstrates various ways to use the AI Agent streaming feature
 */

import React, { useState } from 'react';
import { AIAgentChat } from '@/components/ai-agent/AIAgentChat';
import { useStreamAgentMessage } from '@/hooks/api/useAIAgent';
import { Button } from '@/components/ui/button';

// =====================================================
// Example 1: Basic AIAgentChat Component Usage
// =====================================================

export function Example1_BasicUsage() {
  return (
    <div className="p-4">
      <h2 className="text-2xl font-bold mb-4">Basic Streaming Chat</h2>
      <AIAgentChat
        enableStreaming={true}
        className="w-full max-w-2xl"
      />
    </div>
  );
}

// =====================================================
// Example 2: With Brand Context
// =====================================================

export function Example2_WithBrand() {
  const brandId = 'your-brand-uuid-here';

  return (
    <div className="p-4">
      <h2 className="text-2xl font-bold mb-4">Chat with Brand Context</h2>
      <AIAgentChat
        initialBrandId={brandId}
        enableStreaming={true}
        className="w-full max-w-2xl"
      />
    </div>
  );
}

// =====================================================
// Example 3: Custom Hook Usage with Full Control
// =====================================================

export function Example3_CustomHook() {
  const [message, setMessage] = useState('');
  const [responses, setResponses] = useState<string[]>([]);

  const {
    isStreaming,
    partialContent,
    toolResults,
    error,
    streamMessage,
  } = useStreamAgentMessage();

  const handleSend = async () => {
    if (!message.trim()) return;

    const userMessage = message;
    setMessage('');
    setResponses(prev => [...prev, `User: ${userMessage}`]);

    await streamMessage(
      {
        message: userMessage,
      },
      {
        onText: (content) => {
          // Real-time text update
          console.log('Received text:', content);
        },
        onToolStart: (name) => {
          console.log('Tool started:', name);
        },
        onToolResult: (name, result) => {
          console.log('Tool result:', name, result);
        },
        onComplete: (conversationId, cost) => {
          setResponses(prev => [...prev, `Assistant: ${partialContent}`]);
          console.log('Conversation ID:', conversationId);
          console.log('Cost: $', cost);
        },
        onError: (error) => {
          console.error('Error:', error);
        },
      }
    );
  };

  return (
    <div className="p-4 max-w-2xl">
      <h2 className="text-2xl font-bold mb-4">Custom Hook Example</h2>

      {/* Message history */}
      <div className="space-y-2 mb-4 p-4 border rounded bg-gray-50 h-96 overflow-y-auto">
        {responses.map((resp, i) => (
          <div key={i} className="text-sm">
            {resp}
          </div>
        ))}
        {isStreaming && partialContent && (
          <div className="text-sm">
            Assistant: {partialContent}
            <span className="inline-block w-1 h-4 bg-black ml-1 animate-pulse" />
          </div>
        )}
        {error && (
          <div className="text-sm text-red-600">Error: {error}</div>
        )}
      </div>

      {/* Tool results */}
      {toolResults.length > 0 && (
        <div className="mb-4 p-4 border rounded bg-blue-50">
          <h3 className="font-bold mb-2">Tool Results:</h3>
          {toolResults.map((tr, i) => (
            <div key={i} className="text-sm">
              <strong>{tr.name}:</strong> {JSON.stringify(tr.result, null, 2)}
            </div>
          ))}
        </div>
      )}

      {/* Input */}
      <div className="flex gap-2">
        <input
          type="text"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSend()}
          placeholder="Type a message..."
          className="flex-1 border rounded px-3 py-2"
          disabled={isStreaming}
        />
        <Button onClick={handleSend} disabled={isStreaming || !message.trim()}>
          {isStreaming ? 'Streaming...' : 'Send'}
        </Button>
      </div>
    </div>
  );
}

// =====================================================
// Example 4: Image Generation with Streaming
// =====================================================

export function Example4_ImageGeneration() {
  const [images, setImages] = useState<Array<{ url: string }>>([]);
  const { isStreaming, streamMessage } = useStreamAgentMessage();

  const generateImages = async () => {
    setImages([]);

    await streamMessage(
      {
        message: 'Generate 2 marketing images for a luxury car dealership. One for a hero banner and one for Instagram.',
      },
      {
        onToolResult: (name, result) => {
          if (name === 'generate_images') {
            const imageData = result as { images?: Array<{ url: string }> };
            if (imageData.images) {
              setImages(imageData.images);
            }
          }
        },
      }
    );
  };

  return (
    <div className="p-4 max-w-4xl">
      <h2 className="text-2xl font-bold mb-4">Image Generation Example</h2>

      <Button onClick={generateImages} disabled={isStreaming}>
        {isStreaming ? 'Generating...' : 'Generate Images'}
      </Button>

      {images.length > 0 && (
        <div className="mt-4 grid grid-cols-2 gap-4">
          {images.map((img, i) => (
            <div key={i} className="border rounded p-2">
              <img src={img.url} alt={`Generated ${i + 1}`} className="w-full" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// =====================================================
// Example 5: Marketing Copy with Streaming
// =====================================================

export function Example5_MarketingCopy() {
  const [variations, setVariations] = useState<Array<{ content: string }>>([]);
  const [streamingText, setStreamingText] = useState('');
  const { isStreaming, streamMessage } = useStreamAgentMessage();

  const generateCopy = async () => {
    setVariations([]);
    setStreamingText('');

    await streamMessage(
      {
        message: 'Write 3 variations of email copy for a summer sale at an automotive dealership.',
      },
      {
        onText: (content) => {
          setStreamingText(prev => prev + content);
        },
        onToolResult: (name, result) => {
          if (name === 'generate_copy') {
            const copyData = result as { variations?: Array<{ content: string }> };
            if (copyData.variations) {
              setVariations(copyData.variations);
            }
          }
        },
      }
    );
  };

  return (
    <div className="p-4 max-w-4xl">
      <h2 className="text-2xl font-bold mb-4">Marketing Copy Example</h2>

      <Button onClick={generateCopy} disabled={isStreaming}>
        {isStreaming ? 'Generating...' : 'Generate Copy'}
      </Button>

      {/* Show streaming text */}
      {isStreaming && streamingText && (
        <div className="mt-4 p-4 border rounded bg-blue-50">
          <p className="text-sm whitespace-pre-wrap">
            {streamingText}
            <span className="inline-block w-1.5 h-4 bg-blue-600 ml-1 animate-pulse" />
          </p>
        </div>
      )}

      {/* Show variations */}
      {variations.length > 0 && (
        <div className="mt-4 space-y-4">
          {variations.map((variation, i) => (
            <div key={i} className="border rounded p-4 bg-white">
              <h3 className="font-bold mb-2">Variation {i + 1}</h3>
              <p className="text-sm whitespace-pre-wrap">{variation.content}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// =====================================================
// Example 6: Non-Streaming Fallback
// =====================================================

export function Example6_NonStreamingFallback() {
  return (
    <div className="p-4">
      <h2 className="text-2xl font-bold mb-4">Non-Streaming Mode</h2>
      <p className="mb-4 text-sm text-gray-600">
        This uses the traditional request/response pattern instead of streaming.
        Useful for debugging or when streaming is not supported.
      </p>
      <AIAgentChat
        enableStreaming={false}
        className="w-full max-w-2xl"
      />
    </div>
  );
}

// =====================================================
// Example 7: Real-time Tool Execution Feedback
// =====================================================

export function Example7_ToolExecutionFeedback() {
  const [toolStatus, setToolStatus] = useState<string>('');
  const [currentTool, setCurrentTool] = useState<string>('');
  const { isStreaming, partialContent, streamMessage } = useStreamAgentMessage();

  const runComplexTask = async () => {
    setToolStatus('Starting...');

    await streamMessage(
      {
        message: 'Generate a marketing image for our new SUV, then write copy describing it, and check if it follows our brand guidelines.',
      },
      {
        onText: (content) => {
          setToolStatus('Responding...');
        },
        onToolStart: (name) => {
          setCurrentTool(name);
          setToolStatus(`Executing: ${name.replace(/_/g, ' ')}...`);
        },
        onToolResult: (name, result) => {
          setToolStatus(`Completed: ${name.replace(/_/g, ' ')}`);
        },
        onComplete: () => {
          setToolStatus('Done!');
          setCurrentTool('');
        },
        onError: (error) => {
          setToolStatus(`Error: ${error}`);
        },
      }
    );
  };

  return (
    <div className="p-4 max-w-2xl">
      <h2 className="text-2xl font-bold mb-4">Tool Execution Feedback</h2>

      <Button onClick={runComplexTask} disabled={isStreaming}>
        Run Complex Task
      </Button>

      {/* Status indicator */}
      {toolStatus && (
        <div className="mt-4 p-4 border rounded bg-gray-50">
          <div className="flex items-center gap-2">
            {isStreaming && (
              <div className="w-2 h-2 bg-blue-600 rounded-full animate-pulse" />
            )}
            <span className="font-medium">{toolStatus}</span>
          </div>
          {currentTool && (
            <p className="text-sm text-gray-600 mt-1">
              Current tool: {currentTool}
            </p>
          )}
        </div>
      )}

      {/* Response */}
      {partialContent && (
        <div className="mt-4 p-4 border rounded bg-white">
          <p className="text-sm whitespace-pre-wrap">{partialContent}</p>
        </div>
      )}
    </div>
  );
}

// =====================================================
// Example 8: Complete Page with All Features
// =====================================================

export function Example8_CompletePage() {
  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-6xl mx-auto">
        <h1 className="text-4xl font-bold mb-8">AI Agent Streaming Examples</h1>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="bg-white rounded-lg shadow p-6">
            <Example1_BasicUsage />
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <Example3_CustomHook />
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <Example4_ImageGeneration />
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <Example7_ToolExecutionFeedback />
          </div>
        </div>
      </div>
    </div>
  );
}
