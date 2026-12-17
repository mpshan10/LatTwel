import ModuleDetail from './module-detail'

export default async function ModulePage({ params }: { params: Promise<{ moduleId: string }> }) {
  const { moduleId } = await params
  return <ModuleDetail key={moduleId} moduleId={moduleId} />
}

