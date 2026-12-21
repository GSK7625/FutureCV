import { CvBuilderView } from "~/features/candidate/components/cv-builder/CvBuilderView";

export default function CvBuilderPage() {
  return (
    <>
      <title>Tạo CV - FutureCV</title>
      <meta
        name="description"
        content="Biên tập CV trực tuyến chuẩn ATS và xuất file PDF nhanh chóng trên FutureCV."
      />
      <CvBuilderView />
    </>
  );
}
