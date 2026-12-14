import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ProductIcon } from "../ProductIcon";

/** Pure CSS/SVG device composition. Drawn at 820×500 and scaled to fit its container. */
const W = 820;
const H = 500;

function useFitScale() {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setScale(Math.min(1.25, e.contentRect.width / W)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { ref, scale };
}

function WaveScreen({ radius = 10 }: { radius?: number }) {
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ borderRadius: radius, background: "linear-gradient(160deg,#07122e 0%,#0a1f5c 40%,#0b2d8f 70%,#06123a 100%)" }}>
      <svg viewBox="0 0 400 260" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
        <defs>
          <linearGradient id="w1" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#5fb4ff" stopOpacity=".95" />
            <stop offset=".5" stopColor="#1d6bff" stopOpacity=".9" />
            <stop offset="1" stopColor="#0a2a8a" stopOpacity=".2" />
          </linearGradient>
          <linearGradient id="w2" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#2b7bff" stopOpacity=".1" />
            <stop offset=".6" stopColor="#8fd0ff" stopOpacity=".85" />
            <stop offset="1" stopColor="#2b5bff" stopOpacity=".3" />
          </linearGradient>
        </defs>
        <path d="M-20 200 C 80 120, 160 260, 260 150 S 380 40, 430 80 L 430 300 L -20 300 Z" fill="url(#w1)" opacity=".75" />
        <path d="M-20 120 C 60 60, 140 180, 230 110 S 360 10, 430 30 L 430 70 C 360 60, 300 160, 220 170 S 60 120, -20 190 Z" fill="url(#w2)" />
        <path d="M60 260 C 140 160, 240 220, 300 120 S 400 60, 430 40" stroke="#bfe3ff" strokeOpacity=".5" strokeWidth="2" fill="none" />
      </svg>
      <div className="absolute inset-0" style={{ background: "linear-gradient(120deg,rgba(255,255,255,.18) 0%,rgba(255,255,255,0) 35%)" }} />
    </div>
  );
}

function Tile({ style, children, rotate = 0, delay = 0, slow }: { style: CSSProperties; children: ReactNode; rotate?: number; delay?: number; slow?: boolean }) {
  return (
    <div
      className={slow ? "absolute animate-float-slow" : "absolute animate-float"}
      style={{ ...style, ["--r" as string]: `${rotate}deg`, transform: `rotate(${rotate}deg)`, animationDelay: `${delay}s`, filter: "drop-shadow(0 18px 28px rgba(20,40,120,.22))" }}
    >
      {children}
    </div>
  );
}

export function HeroArt() {
  const { ref, scale } = useFitScale();
  return (
    <div ref={ref} className="relative w-full" style={{ height: H * scale }} aria-hidden>
      <div className="absolute left-0 top-0 origin-top-left" style={{ width: W, height: H, transform: `scale(${scale})` }}>
        {/* soft glow + glass panel */}
        <div className="absolute rounded-full" style={{ left: 250, top: 40, width: 560, height: 420, background: "radial-gradient(closest-side,rgba(96,140,255,.45),rgba(150,120,255,.18) 60%,transparent)", filter: "blur(20px)" }} />
        <div className="absolute rounded-[48px]" style={{ left: 470, top: 10, width: 340, height: 440, background: "linear-gradient(160deg,rgba(255,255,255,.75),rgba(225,233,255,.35))", border: "1px solid rgba(255,255,255,.8)", boxShadow: "0 30px 80px rgba(60,90,200,.12)" }} />

        {/* handwritten note */}
        <div className="absolute z-20 font-hand text-[38px] font-bold leading-[0.95] text-ink" style={{ left: 618, top: 22, transform: "rotate(-14deg)", textShadow: "0 2px 12px rgba(255,255,255,.9)" }}>
          More
          <br />
          <span className="ml-[-22px]">Possibilities...</span>
          <svg width="170" height="22" viewBox="0 0 170 22" className="ml-[-30px] mt-1">
            <path d="M2 18 C 50 4, 110 2, 168 6" stroke="#101828" strokeWidth="3" fill="none" strokeLinecap="round" />
          </svg>
        </div>

        {/* laptop */}
        <div className="absolute" style={{ left: 250, top: 120, width: 400, height: 290, transform: "perspective(1400px) rotateY(-16deg) rotateX(4deg)", transformOrigin: "left bottom" }}>
          <div className="absolute inset-x-0 top-0 rounded-[18px] bg-[#0b0d12] p-[10px] shadow-[0_30px_60px_rgba(15,30,80,.35)]" style={{ height: 270 }}>
            <div className="relative h-full w-full">
              <WaveScreen />
              <div className="absolute left-1/2 top-0 h-[10px] w-[70px] -translate-x-1/2 rounded-b-lg bg-[#0b0d12]" />
            </div>
          </div>
        </div>
        <div className="absolute" style={{ left: 200, top: 380, width: 520, height: 46 }}>
          <div className="absolute inset-x-0 top-0 h-[22px] rounded-[6px_6px_20px_20px]" style={{ background: "linear-gradient(180deg,#e9edf3 0%,#c9d0db 60%,#9aa3b1 100%)", transform: "perspective(600px) rotateX(55deg)", transformOrigin: "top" }} />
          <div className="absolute left-1/2 top-[8px] h-[5px] w-[90px] -translate-x-1/2 rounded-full bg-[#aab2bf]" />
          <div className="absolute inset-x-6 top-[22px] h-6 rounded-full bg-[#1e3a8a]/20 blur-xl" />
        </div>

        {/* phone */}
        <div className="absolute rounded-[34px] bg-[#111318] p-[7px] shadow-[0_30px_50px_rgba(15,30,80,.4)]" style={{ left: 560, top: 230, width: 132, height: 240, transform: "rotate(2deg)" }}>
          <div className="relative h-full w-full">
            <WaveScreen radius={28} />
            <div className="absolute left-1/2 top-2 h-[14px] w-[44px] -translate-x-1/2 rounded-full bg-black" />
          </div>
          <div className="absolute -right-[3px] top-16 h-12 w-[3px] rounded-r bg-[#2a2d33]" />
        </div>

        {/* earbuds case */}
        <div className="absolute" style={{ left: 700, top: 300, width: 112, height: 130 }}>
          <div className="absolute inset-x-0 top-[40px] h-[90px] rounded-[0_0_30px_30px]" style={{ background: "linear-gradient(160deg,#ffffff,#e6eaf0 70%,#cfd5df)", boxShadow: "0 22px 40px rgba(20,40,100,.22), inset 0 -6px 12px rgba(0,0,0,.05)" }} />
          <div className="absolute inset-x-0 top-[4px] h-[40px] rounded-[28px_28px_6px_6px]" style={{ background: "linear-gradient(170deg,#ffffff,#eef1f5)", boxShadow: "inset 0 -2px 0 #dfe4ea" }} />
          {[24, 62].map((x) => (
            <div key={x} className="absolute" style={{ left: x, top: 18 }}>
              <div className="h-[34px] w-[26px] rounded-[14px] bg-white shadow-[inset_-3px_-4px_6px_rgba(0,0,0,.08),0_2px_4px_rgba(0,0,0,.08)]" />
              <div className="absolute left-[7px] top-[8px] size-[11px] rounded-full bg-[#1b1d22]" />
            </div>
          ))}
          <div className="absolute left-1/2 top-[78px] size-[5px] -translate-x-1/2 rounded-full bg-[#c4cad4]" />
        </div>

        {/* floating app tiles */}
        <Tile style={{ left: 175, top: 40 }} rotate={-10}>
          <ProductIcon iconKey="chatgpt" size={128} rounded={0.24} />
        </Tile>
        <Tile style={{ left: 330, top: 0 }} rotate={8} delay={0.8} slow>
          <ProductIcon iconKey="canva" size={124} rounded={0.24} />
        </Tile>
        <Tile style={{ left: 292, top: 128 }} rotate={4} delay={1.6}>
          <div className="rounded-[26px] bg-white p-[7px] shadow-sm">
            <ProductIcon iconKey="notion" size={86} rounded={0.22} />
          </div>
        </Tile>
        <Tile style={{ left: 60, top: 175 }} rotate={-8} delay={0.4} slow>
          <div className="grid place-items-center rounded-[26px] bg-[#F7EFE3] shadow-sm" style={{ width: 118, height: 118 }}>
            <div className="-mt-2 scale-[0.9]">
              <ProductIcon iconKey="claude" size={74} rounded={0.2} />
            </div>
            <span className="-mt-3 font-serif text-[25px] font-semibold tracking-tight text-[#1f1e1d]">Claude</span>
          </div>
        </Tile>
        <Tile style={{ left: 190, top: 245 }} rotate={-4} delay={1.2}>
          <div className="rounded-[26px] bg-white/90 p-1 backdrop-blur" style={{ boxShadow: "inset 0 0 0 1px rgba(255,255,255,.9)" }}>
            <ProductIcon iconKey="gemini" size={104} rounded={0.24} />
          </div>
        </Tile>
      </div>
    </div>
  );
}
