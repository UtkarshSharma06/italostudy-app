import { useNavigate } from 'react-router-dom';
import Layout from '@/components/Layout';
import { usePricing } from '@/context/PricingContext';
import { Join } from '@/desk/chat';
import { useShop } from '@/desk/shop';

export default function CommunityUpgrade() {
    const navigate = useNavigate();
    const { openPricingModal } = usePricing();
    const { plan, text } = useShop();
    const cheapest = [...(plan('global')?.cycles || [])].filter((c) => Number(c.price) > 0).sort((a, b) => Number(a.price) - Number(b.price))[0];
    return (
        <Layout>
            <Join onPlans={openPricingModal} onChat={() => navigate('/dashboard')} price={cheapest && text(Number(cheapest.price), cheapest.regionalPrices)} />
        </Layout>
    );
}
