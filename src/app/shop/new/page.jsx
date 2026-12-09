import NewProductPage from "@/components/Shop/NewProduct";

const NewProduct = ({ searchParams }) => (
  <NewProductPage initialCompanyId={typeof searchParams?.company === "string" ? searchParams.company : ""} />
);

export default NewProduct;
