import { NotFoundView } from "~/features/public/components/NotFoundView";

export function meta() {
  return [{ title: "Không tìm thấy trang - FutureCV" }];
}

export default function NotFoundPage() {
  return <NotFoundView />;
}
