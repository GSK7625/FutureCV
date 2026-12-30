import { NotFoundView } from "~/features/public/components/NotFoundView";

export default function NotFoundPage() {
  return (
    <>
      <title>Không tìm thấy trang - FutureCV</title>
      <meta
        name="description"
        content="Trang bạn tìm kiếm không tồn tại hoặc đã bị di chuyển trên FutureCV."
      />
      <NotFoundView />
    </>
  );
}
