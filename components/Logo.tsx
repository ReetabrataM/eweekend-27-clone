/* eslint-disable @next/next/no-img-element */
export default function Logo({ className = "" }: { className?: string }) {
  return <img className={`logo ${className}`} src="/art/logo.png" alt="E-Weekend" width={1131} height={212} />;
}
