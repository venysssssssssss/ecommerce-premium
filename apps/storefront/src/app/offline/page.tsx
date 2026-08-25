export default function OfflinePage() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="font-mono text-xs uppercase tracking-widest text-mute">Sem conexão</p>
      <h1 className="font-display text-3xl font-semibold">Você está offline</h1>
      <p className="max-w-md text-sm text-mute">
        Verifique sua conexão e tente novamente. Páginas visitadas recentemente continuam
        disponíveis.
      </p>
    </div>
  );
}
