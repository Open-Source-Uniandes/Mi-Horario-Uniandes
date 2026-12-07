export default function LayoutEditar({children}: {children: React.ReactNode}) {
  return children;
}
        
// Solo se generan los ids que existían cuando había un máximo de 5 planes, para enlaces antiguos
export async function generateStaticParams() {
  const planIds = [1, 2, 3, 4, 5];
  return planIds.map(planId => ({
    planId: planId.toString(),
  }));
}
