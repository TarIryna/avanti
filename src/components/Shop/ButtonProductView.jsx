import Link from "next/link";
import { Button } from "../ui"
import { useParams } from 'next/navigation';


const ButtonProductView = () => {
    const { shop } = useParams();
    if (!shop) return null;
    return (
        <Button as={Link} href={`/shop/${encodeURIComponent(shop)}/product/view`}>Товар перегляд</Button>
    )
}

export default ButtonProductView
