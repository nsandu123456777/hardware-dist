import { TextInput, View, Text, Pressable } from 'react-native'
import { forwardRef, useState } from 'react'
import { Ionicons } from '@expo/vector-icons'

interface InputProps {
  label?: string
  placeholder?: string
  value?: string
  onChangeText?: (text: string) => void
  secureTextEntry?: boolean
  keyboardType?: 'default' | 'email-address' | 'numeric' | 'phone-pad'
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters'
  autoComplete?: 'email' | 'password' | 'name' | 'tel' | 'off'
  error?: string
  disabled?: boolean
  className?: string
  multiline?: boolean
  numberOfLines?: number
}

const Input = forwardRef<TextInput, InputProps>(
  (
    {
      label,
      placeholder,
      value,
      onChangeText,
      secureTextEntry = false,
      keyboardType = 'default',
      autoCapitalize = 'none',
      autoComplete = 'off',
      error,
      disabled = false,
      className = '',
      multiline = false,
      numberOfLines = 1,
    },
    ref
  ) => {
    const [showPassword, setShowPassword] = useState(false)
    const [isFocused, setIsFocused] = useState(false)

    const isPassword = secureTextEntry

    return (
      <View className={`mb-4 ${className}`}>
        {label && <Text className="mb-1.5 text-sm font-medium text-secondary-700">{label}</Text>}
        <View className="relative">
          <TextInput
            ref={ref}
            value={value}
            onChangeText={onChangeText}
            placeholder={placeholder}
            placeholderTextColor="#94a3b8"
            secureTextEntry={isPassword && !showPassword}
            keyboardType={keyboardType}
            autoCapitalize={autoCapitalize}
            autoComplete={autoComplete}
            editable={!disabled}
            multiline={multiline}
            numberOfLines={numberOfLines}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            className={`
              rounded-lg border bg-white px-4 py-3 text-base text-secondary-900
              ${isFocused ? 'border-primary-500' : 'border-secondary-200'}
              ${error ? 'border-danger-500' : ''}
              ${disabled ? 'bg-secondary-100 opacity-50' : ''}
              ${isPassword ? 'pr-12' : ''}
              ${multiline ? 'min-h-[100px] text-start' : ''}
            `}
            style={{ textAlignVertical: multiline ? 'top' : 'center' }}
          />
          {isPassword && (
            <Pressable
              onPress={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2"
              style={{ transform: [{ translateY: -12 }] }}
            >
              <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={24} color="#64748b" />
            </Pressable>
          )}
        </View>
        {error && <Text className="mt-1 text-sm text-danger-500">{error}</Text>}
      </View>
    )
  }
)

Input.displayName = 'Input'

export { Input }
