
import InsideRedirectPage from "@/components/Shop/InsideRedirect";

const Return = ({ searchParams }) => (
  <InsideRedirectPage initialCodeFrom={typeof searchParams?.from === "string" ? searchParams.from : ""} />
);

export default Return;
