import { redirect } from "next/navigation";

export default function FoodsRedirectPage() {
  redirect("/products");
}
