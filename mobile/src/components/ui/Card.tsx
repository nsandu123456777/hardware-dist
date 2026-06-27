import { View, Pressable } from 'react-native'
import type { ReactNode } from 'react'

interface CardProps {
  children: ReactNode
  onPress?: () => void
  className?: string
  variant?: 'default' | 'outlined'
}

export function Card({ children, onPress, className = '', variant = 'default' }: CardProps) {
  const baseStyles = 'rounded-xl p-4'
  const variantStyles = {
    default: 'bg-white shadow-sm',
    outlined: 'bg-white border border-secondary-200',
  }

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        className={`${baseStyles} ${variantStyles[variant]} active:opacity-90 ${className}`}
      >
        {children}
      </Pressable>
    )
  }

  return <View className={`${baseStyles} ${variantStyles[variant]} ${className}`}>{children}</View>
}

interface CardHeaderProps {
  children: ReactNode
  className?: string
}

export function CardHeader({ children, className = '' }: CardHeaderProps) {
  return <View className={`mb-3 ${className}`}>{children}</View>
}

interface CardContentProps {
  children: ReactNode
  className?: string
}

export function CardContent({ children, className = '' }: CardContentProps) {
  return <View className={className}>{children}</View>
}

interface CardFooterProps {
  children: ReactNode
  className?: string
}

export function CardFooter({ children, className = '' }: CardFooterProps) {
  return <View className={`mt-3 flex-row items-center ${className}`}>{children}</View>
}
