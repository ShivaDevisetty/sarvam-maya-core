export { PageHeader } from "@/components/ui/PageHeader";
export default function PageHeaderDefault(props: Parameters<typeof import("@/components/ui/PageHeader").PageHeader>[0]) {
  const { PageHeader } = require("@/components/ui/PageHeader");
  return <PageHeader {...props} />;
}

