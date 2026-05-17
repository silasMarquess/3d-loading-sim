// Usa o layout padrão do app, mas a página ocupa a tela inteira
// O importante é que essa aba NÃO carrega o Google Maps, então não há conflito de WebGL
export default function Visualizacao3DLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
