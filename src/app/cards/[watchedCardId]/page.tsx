import { notFound } from "next/navigation";
import { CardDetail } from "@/components/card-detail";
import { getCardDetailData } from "@/lib/card-detail-data";

export const dynamic = "force-dynamic";

export default async function CardDetailPage({
  params,
}: {
  params: Promise<{ watchedCardId: string }>;
}) {
  const { watchedCardId } = await params;
  const data = await getCardDetailData(watchedCardId);

  if (!data) {
    notFound();
  }

  return <CardDetail data={data} />;
}
