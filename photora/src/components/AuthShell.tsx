export default function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="grid min-h-dvh md:grid-cols-[1.1fr_1fr]">
      <aside className="flex flex-col justify-between gap-12 bg-graphite p-8 text-paper md:p-14">
        <p className="rise font-display text-2xl">Photora</p>
        <p className="rise rise-d1 font-display text-4xl leading-[1.05] md:text-7xl">
          Suas fotografias, em ordem.
        </p>
      </aside>
      <section className="rise rise-d2 flex items-center justify-center p-8 md:p-14">{children}</section>
    </main>
  );
}
