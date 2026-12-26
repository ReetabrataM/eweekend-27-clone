import SealButton from "./SealButton";
import Logo from "./Logo";

export default function ComingSoon({ title, text }: { title: string; text: string }) {
  return (
    <main className="soon">
      <div className="soon-panel">
        <Logo className="soon-logo" />
        <h1>{title}</h1>
        <p>{text}</p>
        <SealButton href="/">Back to home</SealButton>
      </div>
    </main>
  );
}
