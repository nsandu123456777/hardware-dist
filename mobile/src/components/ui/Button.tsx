import { Pressable, Text, ActivityIndicator, View } from 'react-native'
import { forwardRef } from 'react'

interface ButtonProps {
  onPress?: () => void
  title: string
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'success'
  size?: 'sm' | 'md' | 'lg'
  disabled?: boolean
  loading?: boolean
  icon?: React.ReactNode
  className?: string
}

const Button = forwardRef<View, ButtonProps>(
  ({ onPress, title, variant = 'primary', size = 'md', disabled = false, loading = false, icon, className = '' }, ref) => {
    const baseStyles = 'flex-row items-center justify-center rounded-lg'

    const variantStyles = {
      primary: 'bg-primary-600 active:bg-primary-700',
      secondary: 'bg-secondary-600 active:bg-secondary-700',
      outline: 'border-2 border-primary-600 bg-transparent active:bg-primary-50',
      ghost: 'bg-transparent active:bg-secondary-100',
      danger: 'bg-danger-500 active:bg-danger-600',
      success: 'bg-success-600 active:bg-success-700',
    }

    const sizeStyles = {
      sm: 'px-3 py-2',
      md: 'px-4 py-3',
      lg: 'px-6 py-4',
    }

    const textVariantStyles = {
      primary: 'text-white',
      secondary: 'text-white',
      outline: 'text-primary-600',
      ghost: 'text-secondary-700',
      danger: 'text-white',
      success: 'text-white',
    }

    const textSizeStyles = {
      sm: 'text-sm',
      md: 'text-base',
      lg: 'text-lg',
    }

    const disabledStyles = disabled || loading ? 'opacity-50' : ''

    return (
      <Pressable
        ref={ref}
        onPress={onPress}
        disabled={disabled || loading}
        className={`${baseStyles} ${variantStyles[variant]} ${sizeStyles[size]} ${disabledStyles} ${className}`}
      >
        {loading ? (
          <ActivityIndicator size="small" color={variant === 'outline' || variant === 'ghost' ? '#dc2626' : '#ffffff'} />
        ) : (
          <>
            {icon && <View className="mr-2">{icon}</View>}
            <Text className={`font-semibold ${textVariantStyles[variant]} ${textSizeStyles[size]}`}>{title}</Text>
          </>
        )}
      </Pressable>
    )
  }
)

Button.displayName = 'Button'

export { Button }
