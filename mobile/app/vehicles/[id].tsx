import {
  View,
  Text,
  ScrollView,
  Pressable,
  Image,
  ActivityIndicator,
  Alert,
  Linking,
  Share,
  Dimensions,
} from 'react-native'
import { useState, useRef } from 'react'
import { SafeAreaView } from 'react-native-safe-area-context'
import { router, Stack, useLocalSearchParams } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useVehicle, useUpdateVehicleStatus } from '@/hooks/api/useVehicles'
import { Badge, Button, Card, CardContent } from '@/components/ui'

const { width: SCREEN_WIDTH } = Dimensions.get('window')

const statusConfig: Record<string, { label: string; variant: 'default' | 'success' | 'info' | 'warning' | 'danger' }> = {
  available: { label: 'Available', variant: 'success' },
  reserved: { label: 'Reserved', variant: 'warning' },
  sold: { label: 'Sold', variant: 'default' },
  incoming: { label: 'Incoming', variant: 'info' },
  on_order: { label: 'On Order', variant: 'info' },
}

function formatCurrency(amount: number | null | undefined, currency = 'ZAR'): string {
  if (amount === null || amount === undefined) return '-'
  return new Intl.NumberFormat('en-ZA', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount)
}

function formatMileage(mileage: number | undefined, unit = 'km'): string {
  if (!mileage) return '-'
  return `${mileage.toLocaleString()} ${unit}`
}

interface DetailRowProps {
  label: string
  value: string | number | null | undefined
  icon?: keyof typeof Ionicons.glyphMap
}

function DetailRow({ label, value, icon }: DetailRowProps) {
  if (value === null || value === undefined || value === '') return null
  return (
    <View className="flex-row items-center justify-between border-b border-secondary-100 py-3">
      <View className="flex-row items-center">
        {icon && <Ionicons name={icon} size={18} color="#64748b" className="mr-2" />}
        <Text className="text-secondary-500">{label}</Text>
      </View>
      <Text className="font-medium text-secondary-900">{value}</Text>
    </View>
  )
}

export default function VehicleDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { data: vehicle, isLoading, error } = useVehicle(id)
  const updateStatus = useUpdateVehicleStatus()
  const [imageIndex, setImageIndex] = useState(0)
  const scrollRef = useRef<ScrollView>(null)

  if (isLoading) {
    return (
      <>
        <Stack.Screen options={{ title: 'Loading...' }} />
        <View className="flex-1 items-center justify-center bg-white">
          <ActivityIndicator size="large" color="#dc2626" />
        </View>
      </>
    )
  }

  if (error || !vehicle) {
    return (
      <>
        <Stack.Screen options={{ title: 'Error' }} />
        <View className="flex-1 items-center justify-center bg-white p-4">
          <Ionicons name="alert-circle-outline" size={48} color="#dc2626" />
          <Text className="mt-4 text-lg font-medium text-secondary-900">Vehicle not found</Text>
          <Button title="Go Back" onPress={() => router.back()} className="mt-4" />
        </View>
      </>
    )
  }

  const status = statusConfig[vehicle.status] || statusConfig.available
  const displayPrice = vehicle.salePrice || vehicle.listPrice || vehicle.costPrice
  const vehicleName = `${vehicle.year} ${vehicle.make} ${vehicle.model}`

  const handleShare = async () => {
    try {
      await Share.share({
        title: vehicleName,
        message: `Check out this ${vehicleName}${vehicle.variant ? ` ${vehicle.variant}` : ''} - ${formatCurrency(displayPrice, vehicle.currency)}`,
      })
    } catch (err) {
      // User cancelled
    }
  }

  const handleStatusChange = (newStatus: string) => {
    Alert.alert('Change Status', `Change vehicle status to ${newStatus}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Confirm',
        onPress: () => {
          updateStatus.mutate({ id: vehicle.id, status: newStatus })
        },
      },
    ])
  }

  const handleCreateQuote = () => {
    router.push({
      pathname: '/vehicles/create-quote',
      params: { vehicleId: vehicle.id },
    })
  }

  const handleCreateInvoice = () => {
    router.push({
      pathname: '/vehicles/create-invoice',
      params: { vehicleId: vehicle.id },
    })
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: vehicleName,
          headerRight: () => (
            <Pressable onPress={handleShare} className="p-2">
              <Ionicons name="share-outline" size={24} color="#dc2626" />
            </Pressable>
          ),
        }}
      />
      <SafeAreaView className="flex-1 bg-secondary-50" edges={['bottom']}>
        <ScrollView ref={scrollRef} className="flex-1">
          {/* Hero Image */}
          <View className="bg-secondary-200" style={{ height: 240 }}>
            {vehicle.primaryImage?.url ? (
              <Image source={{ uri: vehicle.primaryImage.url }} className="h-full w-full" resizeMode="cover" />
            ) : (
              <View className="h-full w-full items-center justify-center bg-secondary-100">
                <Ionicons name="car-outline" size={64} color="#94a3b8" />
              </View>
            )}
            {/* Status Badge Overlay */}
            <View className="absolute bottom-3 left-3">
              <Badge label={status.label} variant={status.variant} />
            </View>
          </View>

          {/* Main Info */}
          <View className="bg-white px-4 py-4">
            <Text className="text-2xl font-bold text-secondary-900">{vehicleName}</Text>
            {vehicle.variant && <Text className="mt-1 text-lg text-secondary-500">{vehicle.variant}</Text>}
            <Text className="mt-2 text-3xl font-bold text-primary-600">
              {formatCurrency(displayPrice, vehicle.currency)}
            </Text>

            {/* Stock & Branch */}
            <View className="mt-3 flex-row flex-wrap">
              {vehicle.stockNumber && (
                <View className="mr-4 flex-row items-center">
                  <Ionicons name="barcode-outline" size={16} color="#64748b" />
                  <Text className="ml-1 text-sm text-secondary-500">Stock: {vehicle.stockNumber}</Text>
                </View>
              )}
              {vehicle.branch && (
                <View className="flex-row items-center">
                  <Ionicons name="location-outline" size={16} color="#64748b" />
                  <Text className="ml-1 text-sm text-secondary-500">{vehicle.branch.name}</Text>
                </View>
              )}
            </View>
          </View>

          {/* Quick Actions */}
          <View className="flex-row bg-white px-4 pb-4">
            <Button
              title="Create Quote"
              onPress={handleCreateQuote}
              variant="primary"
              size="md"
              className="mr-2 flex-1"
              icon={<Ionicons name="document-text-outline" size={18} color="#fff" />}
            />
            <Button
              title="Create Invoice"
              onPress={handleCreateInvoice}
              variant="outline"
              size="md"
              className="flex-1"
              icon={<Ionicons name="receipt-outline" size={18} color="#dc2626" />}
            />
          </View>

          {/* Specifications */}
          <View className="mt-3 bg-white px-4 py-4">
            <Text className="mb-2 text-lg font-semibold text-secondary-900">Specifications</Text>
            <DetailRow label="Mileage" value={formatMileage(vehicle.mileage, vehicle.mileageUnit)} icon="speedometer-outline" />
            <DetailRow label="Transmission" value={vehicle.transmission} icon="cog-outline" />
            <DetailRow label="Fuel Type" value={vehicle.fuelType} icon="flash-outline" />
            <DetailRow label="Engine" value={vehicle.engineSize} icon="construct-outline" />
            <DetailRow label="Drivetrain" value={vehicle.drivetrain} icon="git-branch-outline" />
            <DetailRow label="Body Type" value={vehicle.bodyType} icon="car-outline" />
            <DetailRow label="Doors" value={vehicle.doors} icon="enter-outline" />
            <DetailRow label="Seats" value={vehicle.seats} icon="people-outline" />
            <DetailRow label="Exterior Color" value={vehicle.exteriorColor} icon="color-palette-outline" />
            <DetailRow label="Interior Color" value={vehicle.interiorColor} icon="color-fill-outline" />
          </View>

          {/* Identification */}
          <View className="mt-3 bg-white px-4 py-4">
            <Text className="mb-2 text-lg font-semibold text-secondary-900">Identification</Text>
            <DetailRow label="VIN" value={vehicle.vin} icon="finger-print-outline" />
            <DetailRow label="Registration" value={vehicle.registrationNo} icon="card-outline" />
            <DetailRow label="Stock Number" value={vehicle.stockNumber} icon="barcode-outline" />
          </View>

          {/* Pricing */}
          <View className="mt-3 bg-white px-4 py-4">
            <Text className="mb-2 text-lg font-semibold text-secondary-900">Pricing</Text>
            <DetailRow label="List Price" value={formatCurrency(vehicle.listPrice, vehicle.currency)} icon="pricetag-outline" />
            <DetailRow label="Sale Price" value={formatCurrency(vehicle.salePrice, vehicle.currency)} icon="cash-outline" />
            {vehicle.costPrice && (
              <DetailRow label="Cost Price" value={formatCurrency(vehicle.costPrice, vehicle.currency)} icon="wallet-outline" />
            )}
          </View>

          {/* Features */}
          {vehicle.features && vehicle.features.length > 0 && (
            <View className="mt-3 bg-white px-4 py-4">
              <Text className="mb-3 text-lg font-semibold text-secondary-900">Features</Text>
              <View className="flex-row flex-wrap">
                {vehicle.features.map((feature, index) => (
                  <View key={index} className="mb-2 mr-2 flex-row items-center rounded-full bg-secondary-100 px-3 py-1">
                    <Ionicons name="checkmark-circle" size={14} color="#16a34a" />
                    <Text className="ml-1 text-sm text-secondary-700">{feature}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Description */}
          {vehicle.description && (
            <View className="mt-3 bg-white px-4 py-4">
              <Text className="mb-2 text-lg font-semibold text-secondary-900">Description</Text>
              <Text className="leading-6 text-secondary-600">{vehicle.description}</Text>
            </View>
          )}

          {/* Status Actions */}
          {vehicle.status !== 'SOLD' && (
            <View className="mt-3 bg-white px-4 py-4">
              <Text className="mb-3 text-lg font-semibold text-secondary-900">Change Status</Text>
              <View className="flex-row flex-wrap">
                {vehicle.status !== 'IN_STOCK' && (
                  <Pressable
                    onPress={() => handleStatusChange('IN_STOCK')}
                    className="mb-2 mr-2 rounded-lg border border-success-500 bg-success-50 px-4 py-2"
                  >
                    <Text className="font-medium text-success-700">Mark Available</Text>
                  </Pressable>
                )}
                {vehicle.status !== 'RESERVED' && (
                  <Pressable
                    onPress={() => handleStatusChange('RESERVED')}
                    className="mb-2 mr-2 rounded-lg border border-warning-500 bg-warning-50 px-4 py-2"
                  >
                    <Text className="font-medium text-warning-700">Mark Reserved</Text>
                  </Pressable>
                )}
                <Pressable
                  onPress={() => handleStatusChange('SOLD')}
                  className="mb-2 rounded-lg border border-secondary-300 bg-secondary-50 px-4 py-2"
                >
                  <Text className="font-medium text-secondary-700">Mark Sold</Text>
                </Pressable>
              </View>
            </View>
          )}

          {/* Bottom spacing */}
          <View className="h-6" />
        </ScrollView>
      </SafeAreaView>
    </>
  )
}
