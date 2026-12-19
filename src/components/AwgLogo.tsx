export default function AwgLogo({ className = 'h-8 w-auto' }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/AWG_logo_weis.png"
      alt="AWG"
      width={1046}
      height={588}
      className={className}
    />
  )
}
