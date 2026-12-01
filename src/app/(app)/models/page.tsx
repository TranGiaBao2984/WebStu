import { listStudioModels, listStudioModelStyles } from "@/features/models/queries";
import { ModelsClient } from "@/components/models/models-client";

export default async function ModelsPage() {
  const [{ models, tableMissing }, { styles, stylesTableMissing }] = await Promise.all([
    listStudioModels(),
    listStudioModelStyles(),
  ]);

  return (
    <ModelsClient
      initialModels={models}
      initialStyles={styles}
      tableMissing={tableMissing}
      stylesTableMissing={stylesTableMissing}
    />
  );
}