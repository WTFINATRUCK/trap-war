import { useState } from "react";
import BaseOnboardingProof from "@/components/BaseOnboardingProof";
import "@/styles/play-demo.css";

export default function PlayDemoPage() {
  const [started, setStarted] = useState(false);
  const [session, setSession] = useState(0);
  const restart = () => { setStarted(false); setSession(value => value + 1); };
  return <main className="public-demo">
    <header><a href="/">TRAP WARS</a><span>PUBLIC DEMO</span></header>
    <section className="demo-stage">{started
      ? <iframe key={session} src="/demo/" title="Trap Wars playable demo" allow="fullscreen; autoplay" />
      : <div className="demo-start"><img src="/investor/02-street.jpg" alt="Trap Wars street at night" /><div className="demo-shade" /><div className="demo-copy"><p>DAY 01 · FOUR BUYERS WAITING</p><h1>TRAP <em>WARS</em></h1><button onClick={() => setStarted(true)}>START SHIFT</button><small>Runs in the browser on desktop and phones. No wallet required.</small></div></div>}
    </section>
    <nav><a href="/">PROJECT OVERVIEW</a><a href="/demo/" target="_blank" rel="noopener">OPEN IN NEW VIEW</a>{started && <button onClick={restart}>RESTART DEMO</button>}</nav>
    <section className="demo-base"><div><p>OPTIONAL AFTER GAMEPLAY</p><h2>Carry proof of progress to Base Sepolia.</h2><span>The demo starts with the game. Wallet connection remains optional and does not affect your run.</span></div><BaseOnboardingProof /></section>
  </main>;
}
