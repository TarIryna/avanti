'use client'
import { useState } from 'react';
import { useParams } from 'next/navigation';
import * as S from './styles'
import { Button } from '@/components/ui';
import { registerDynamicModal } from '@/helpers/useDynamicModal';
import { MODALS } from '@/constants/constants';
import { useModal } from '@ebay/nice-modal-react';
import toast from 'react-hot-toast';
import { getKyivDateKey } from '@/helpers/redirectReport';

registerDynamicModal(
  MODALS.REPORTS,
  import("@/components/modals/ReportsModal/ReportsModal")
);

const Reports = ({shop}) => {
    const [loading, setLoading] = useState(null)
    const params = useParams()
    const reportShop = shop ?? params?.shop
    const {show} = useModal(MODALS.REPORTS)

    const openReport = async (photoReport) => {
    const date = getKyivDateKey();
    const query = new URLSearchParams({ start: date, end: date });
    if (photoReport) query.set("view", "photo");
    setLoading(photoReport ? "photo" : "day");
    try {
        const res = await fetch(`/api/shop/day/${encodeURIComponent(reportShop)}?${query}`);
        const result = await res.json();
        if (!res.ok || !result) throw new Error(result?.error || 'Не вдалося завантажити звіт');
        show({ report: result, shop: reportShop, photoReport, date });
    } catch (e) {
        toast.error(e.message || 'Не вдалося завантажити звіт');
    } finally {
        setLoading(null);
    }
    }

    return (
        <S.Wrapper>
           <Button loading={loading === "day"} disabled={!reportShop || loading !== null} onClick={() => openReport(false)}>Звіт за день</Button>
           <Button loading={loading === "photo"} disabled={!reportShop || loading !== null} onClick={() => openReport(true)}>Фото-звіт</Button>
        </S.Wrapper>
    )
}

export default Reports
