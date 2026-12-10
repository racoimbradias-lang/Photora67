// Ao contrário do layout, o template é remontado a cada navegação.
// Assim, cada página entra com uma transição suave.
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
