import Image from 'next/image'

interface AvatarProps {
  size?: number
  imageUrl?: string
}

export function DemoUserAvatar({ size = 32, imageUrl }: AvatarProps) {
  return (
    <div
      className="rounded-full overflow-hidden flex items-center justify-center flex-shrink-0 shadow"
      style={{
        width: size,
        height: size,
        backgroundColor: '#62add1'
      }}
    >
      {imageUrl ? (
        <Image
          src={imageUrl}
          alt="User Avatar"
          width={size}
          height={size}
          className="object-cover object-top scale-150"
        />
      ) : (
        <span className="text-white text-sm font-medium">U</span>
      )}
    </div>
  )
}

export function DemoDupeAvatar({ size = 32, imageUrl }: AvatarProps) {
  return (
    <div
      className="rounded-full overflow-hidden flex items-center justify-center flex-shrink-0 shadow border-2"
      style={{
        width: size,
        height: size,
        background: imageUrl ? 'white' : 'linear-gradient(to bottom right, #62add1, #4a8fb8)',
        borderColor: '#62add1'
      }}
    >
      {imageUrl ? (
        <Image
          src={imageUrl}
          alt="Dupe Avatar"
          width={size}
          height={size}
          className="object-cover object-top scale-150"
        />
      ) : (
        <span className="text-white text-sm font-bold">D</span>
      )}
    </div>
  )
} 