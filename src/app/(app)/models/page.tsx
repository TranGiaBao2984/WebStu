import { listStudioModels } from "@/features/models/queries";
import { ModelsClient } from "@/components/models/models-client";

export default async function ModelsPage() {
  const { models, tableMissing } = await listStudioModels();

  return <ModelsClient initialModels={models} tableMissing={tableMissing} />;
}