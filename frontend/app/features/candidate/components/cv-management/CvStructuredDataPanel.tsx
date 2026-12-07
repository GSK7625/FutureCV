/**
 * @file CvStructuredDataPanel.tsx
 * @description Panel hiển thị và chỉnh sửa dữ liệu trích xuất tự động từ CV (AI CV Analyzer).
 * - Gọi GET /api/candidate/cvs/{id}/structured-data
 * - Chỉnh sửa & lưu via PUT /api/candidate/cvs/{id}/structured-data
 * - Khôi phục bản gốc via POST /api/candidate/cvs/{id}/structured-data/revert
 */

import { useState, type KeyboardEvent } from "react";
import {
  IconAlertTriangle,
  IconBriefcase,
  IconCertificate,
  IconCheck,
  IconCode,
  IconDeviceFloppy,
  IconInfoCircle,
  IconPencil,
  IconPlus,
  IconRestore,
  IconSchool,
  IconSparkles,
  IconTags,
  IconTrash,
  IconUser,
  IconX,
} from "@tabler/icons-react";
import {
  useCvStructuredData,
  useRevertCvStructuredData,
  useUpdateCvStructuredData,
} from "../../hooks/useCandidateCvs";
import type {
  CvEducationDto,
  CvExperienceDto,
  CvProjectDto,
  StructuredCvDataDto,
} from "../../types/cv.types";

interface CvStructuredDataPanelProps {
  cvId: string;
}

const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function normalizeDraft(raw: StructuredCvDataDto): StructuredCvDataDto {
  return {
    fullName: raw.fullName ?? "",
    email: raw.email ?? "",
    phone: raw.phone ?? "",
    summary: raw.summary ?? "",
    skills: [...(raw.skills ?? [])],
    certificates: [...(raw.certificates ?? [])],
    experiences: (raw.experiences ?? []).map((e) => ({
      companyName: e.companyName ?? "",
      position: e.position ?? "",
      startDate: e.startDate ? e.startDate.slice(0, 10) : "",
      endDate: e.endDate ? e.endDate.slice(0, 10) : "",
      isCurrent: Boolean(e.isCurrent),
      description: e.description ?? "",
    })),
    educations: (raw.educations ?? []).map((e) => ({
      school: e.school ?? "",
      degree: e.degree ?? "",
      major: e.major ?? "",
      startYear: e.startYear ?? null,
      endYear: e.endYear ?? null,
      description: e.description ?? "",
    })),
    projects: (raw.projects ?? []).map((p) => ({
      name: p.name ?? "",
      role: p.role ?? "",
      startDate: p.startDate ?? null,
      endDate: p.endDate ?? null,
      isCurrent: Boolean(p.isCurrent),
      description: p.description ?? "",
      technologies: p.technologies ?? "",
    })),
  };
}

function formatDateRange(start?: string | null, end?: string | null, isCurrent?: boolean) {
  const s = start ? start.slice(0, 7) : "";
  if (isCurrent) return s ? `${s} - Hiện tại` : "Hiện tại";
  const e = end ? end.slice(0, 7) : "";
  if (s && e) return `${s} - ${e}`;
  return s || e || "Chưa rõ thời gian";
}

function formatYearRange(start?: number | null, end?: number | null) {
  if (start && end) return `${start} - ${end}`;
  if (end) return `Tốt nghiệp ${end}`;
  if (start) return `Từ ${start}`;
  return "";
}

function EmptyText({ text = "Chưa có dữ liệu" }: { text?: string }) {
  return <p className="text-xs italic text-ink-muted">{text}</p>;
}

function SectionHeading({
  icon,
  title,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-navy">
        {icon}
        <span>{title}</span>
      </div>
      {action}
    </div>
  );
}

function TagEditor({
  items,
  placeholder,
  onChange,
}: {
  items: string[];
  placeholder: string;
  onChange: (next: string[]) => void;
}) {
  const [input, setInput] = useState("");

  const addTag = () => {
    const trimmed = input.trim();
    if (!trimmed) return;
    if (!items.some((item) => item.toLowerCase() === trimmed.toLowerCase())) {
      onChange([...items, trimmed]);
    }
    setInput("");
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      addTag();
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {items.map((item, idx) => (
          <span
            key={`${item}-${idx}`}
            className="inline-flex items-center gap-1 rounded-full border border-navy/15 bg-navy/6 px-2.5 py-0.5 text-xs font-semibold text-navy"
          >
            {item}
            <button
              type="button"
              onClick={() => onChange(items.filter((_, i) => i !== idx))}
              className="text-ink-muted hover:text-danger transition-colors"
              aria-label={`Xóa ${item}`}
            >
              <IconX size={12} />
            </button>
          </span>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="flex-1 rounded-lg border border-border-strong bg-surface px-3 py-1.5 text-xs text-ink outline-none focus:border-navy"
        />
        <button
          type="button"
          onClick={addTag}
          className="inline-flex items-center gap-1 rounded-lg border border-navy/20 bg-navy/5 px-2.5 py-1.5 text-xs font-semibold text-navy hover:bg-navy/10 transition-colors"
        >
          <IconPlus size={13} />
          Thêm
        </button>
      </div>
    </div>
  );
}

export function CvStructuredDataPanel({ cvId }: CvStructuredDataPanelProps) {
  const { data: response, isLoading, isError } = useCvStructuredData(cvId);
  const updateMutation = useUpdateCvStructuredData(cvId);
  const revertMutation = useRevertCvStructuredData(cvId);

  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState<StructuredCvDataDto | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  if (isLoading) {
    return (
      <div className="space-y-3 py-4">
        <div className="h-5 w-48 animate-pulse rounded bg-surface-low" />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="h-20 animate-pulse rounded-xl bg-surface-low" />
          <div className="h-20 animate-pulse rounded-xl bg-surface-low" />
        </div>
        <div className="h-24 animate-pulse rounded-xl bg-surface-low" />
      </div>
    );
  }

  if (isError || !response) {
    return (
      <div className="flex flex-col items-center gap-2 py-6 text-center">
        <IconAlertTriangle size={28} className="text-danger opacity-60" />
        <p className="text-sm text-ink-variant">Không thể tải dữ liệu trích xuất của CV.</p>
      </div>
    );
  }

  const viewData = response.data;
  const certificates = viewData.certificates ?? [];

  const startEditing = () => {
    setDraft(normalizeDraft(viewData));
    setValidationError(null);
    setIsEditing(true);
  };

  const cancelEditing = () => {
    setIsEditing(false);
    setDraft(null);
    setValidationError(null);
  };

  const handleSave = async () => {
    if (!draft) return;
    setValidationError(null);

    const cleanedExperiences: CvExperienceDto[] = [];
    for (let i = 0; i < draft.experiences.length; i++) {
      const exp = draft.experiences[i];
      if (!exp.companyName.trim() && !exp.position?.trim()) {
        setValidationError(`Kinh nghiệm #${i + 1}: vui lòng nhập tên công ty hoặc vị trí.`);
        return;
      }
      const start = exp.startDate?.trim() ?? "";
      if (!DATE_ONLY_REGEX.test(start)) {
        setValidationError(`Kinh nghiệm #${i + 1}: vui lòng chọn ngày bắt đầu hợp lệ (YYYY-MM-DD).`);
        return;
      }
      const end = exp.isCurrent ? null : (exp.endDate?.trim() || null);
      if (end && !DATE_ONLY_REGEX.test(end)) {
        setValidationError(`Kinh nghiệm #${i + 1}: ngày kết thúc không hợp lệ (YYYY-MM-DD).`);
        return;
      }
      cleanedExperiences.push({
        companyName: exp.companyName.trim(),
        position: exp.position?.trim() || null,
        startDate: start,
        endDate: end,
        isCurrent: Boolean(exp.isCurrent),
        description: exp.description?.trim() || null,
      });
    }

    const cleanedEducations: CvEducationDto[] = draft.educations
      .filter((edu) => edu.school.trim() || edu.degree?.trim() || edu.major?.trim())
      .map((edu) => ({
        school: edu.school.trim(),
        degree: edu.degree?.trim() || null,
        major: edu.major?.trim() || null,
        startYear: edu.startYear ? Number(edu.startYear) : null,
        endYear: edu.endYear ? Number(edu.endYear) : null,
        description: edu.description?.trim() || null,
      }));

    const cleanedProjects: CvProjectDto[] = draft.projects
      .filter((proj) => proj.name.trim())
      .map((proj) => ({
        name: proj.name.trim(),
        role: proj.role?.trim() || null,
        startDate: proj.startDate || null,
        endDate: proj.endDate || null,
        isCurrent: Boolean(proj.isCurrent),
        description: proj.description?.trim() || null,
        technologies: proj.technologies?.trim() || null,
      }));

    const payload: StructuredCvDataDto = {
      fullName: draft.fullName.trim(),
      email: draft.email?.trim() || null,
      phone: draft.phone?.trim() || null,
      summary: draft.summary?.trim() || null,
      skills: draft.skills.map((s) => s.trim()).filter(Boolean),
      certificates: (draft.certificates ?? []).map((c) => c.trim()).filter(Boolean),
      experiences: cleanedExperiences,
      educations: cleanedEducations,
      projects: cleanedProjects,
    };

    try {
      await updateMutation.mutateAsync(payload);
      setIsEditing(false);
      setDraft(null);
    } catch {
      // Toast is already handled inside useUpdateCvStructuredData
    }
  };

  const handleRevert = async () => {
    try {
      await revertMutation.mutateAsync();
      setIsEditing(false);
      setDraft(null);
      setValidationError(null);
    } catch {
      // Toast is already handled inside useRevertCvStructuredData
    }
  };

  const isBusy = updateMutation.isPending || revertMutation.isPending;

  return (
    <div className="space-y-4">
      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border-subtle">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-bold text-navy">Dữ liệu trích xuất từ CV</h3>
          {response.isVerifiedByUser ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-success/30 bg-success/10 px-2.5 py-0.5 text-[11px] font-semibold text-success">
              <IconCheck size={12} />
              Đã xác nhận bởi bạn
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full border border-gold/30 bg-gold/10 px-2.5 py-0.5 text-[11px] font-semibold text-gold">
              <IconSparkles size={12} />
              Trích xuất tự động bởi AI
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isEditing ? (
            <>
              {response.isVerifiedByUser && (
                <button
                  type="button"
                  onClick={handleRevert}
                  disabled={isBusy}
                  className="inline-flex items-center gap-1 rounded-lg border border-border-strong bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink-variant hover:border-navy/30 hover:text-navy transition-colors disabled:opacity-50"
                >
                  <IconRestore size={13} />
                  {revertMutation.isPending ? "Đang khôi phục..." : "Khôi phục bản gốc"}
                </button>
              )}
              <button
                type="button"
                onClick={startEditing}
                disabled={isBusy}
                className="inline-flex items-center gap-1 rounded-lg border border-navy/20 bg-navy/5 px-3 py-1.5 text-xs font-semibold text-navy hover:bg-navy/10 transition-colors disabled:opacity-50"
              >
                <IconPencil size={13} />
                Chỉnh sửa
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={cancelEditing}
                disabled={isBusy}
                className="inline-flex items-center gap-1 rounded-lg border border-border-strong bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink-variant hover:text-navy transition-colors disabled:opacity-50"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={isBusy}
                className="inline-flex items-center gap-1 rounded-lg bg-navy px-3 py-1.5 text-xs font-semibold text-white hover:bg-navy-secondary transition-colors disabled:opacity-50"
              >
                <IconDeviceFloppy size={13} />
                {updateMutation.isPending ? "Đang lưu..." : "Lưu thay đổi"}
              </button>
            </>
          )}
        </div>
      </div>

      {validationError && (
        <div className="flex items-start gap-2 rounded-lg border border-danger/25 bg-danger/5 px-3 py-2 text-xs text-danger">
          <IconAlertTriangle size={14} className="shrink-0 mt-0.5" />
          <span>{validationError}</span>
        </div>
      )}

      {/* VIEW MODE */}
      {!isEditing && (
        <div className="space-y-3.5">
          {/* Personal info */}
          <div className="rounded-xl border border-border-subtle bg-surface-low/60 p-3.5 space-y-2">
            <SectionHeading icon={<IconUser size={13} />} title="Thông tin cá nhân" />
            <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
              <div>
                <span className="text-ink-muted block">Họ tên</span>
                <span className="font-semibold text-ink">{viewData.fullName || "Chưa trích xuất"}</span>
              </div>
              <div>
                <span className="text-ink-muted block">Email</span>
                <span className="font-semibold text-ink break-all">{viewData.email || "Chưa trích xuất"}</span>
              </div>
              <div>
                <span className="text-ink-muted block">Số điện thoại</span>
                <span className="font-semibold text-ink">{viewData.phone || "Chưa trích xuất"}</span>
              </div>
            </div>
          </div>

          {/* Summary */}
          <div className="rounded-xl border border-border-subtle bg-surface-low/60 p-3.5 space-y-1.5">
            <SectionHeading icon={<IconInfoCircle size={13} />} title="Tóm tắt sự nghiệp" />
            {viewData.summary ? (
              <p className="text-xs text-ink-variant leading-relaxed whitespace-pre-line">{viewData.summary}</p>
            ) : (
              <EmptyText />
            )}
          </div>

          {/* Skills */}
          <div className="rounded-xl border border-border-subtle bg-surface-low/60 p-3.5 space-y-2">
            <SectionHeading icon={<IconTags size={13} />} title={`Kỹ năng (${viewData.skills?.length ?? 0})`} />
            {viewData.skills && viewData.skills.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {viewData.skills.map((skill, i) => (
                  <span
                    key={`${skill}-${i}`}
                    className="inline-flex items-center rounded-full border border-navy/15 bg-navy/6 px-2.5 py-0.5 text-[11px] font-semibold text-navy"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            ) : (
              <EmptyText />
            )}
          </div>

          {/* Experience */}
          <div className="rounded-xl border border-border-subtle bg-surface-low/60 p-3.5 space-y-2.5">
            <SectionHeading
              icon={<IconBriefcase size={13} />}
              title={`Kinh nghiệm làm việc (${viewData.experiences?.length ?? 0})`}
            />
            {viewData.experiences && viewData.experiences.length > 0 ? (
              <div className="space-y-2.5">
                {viewData.experiences.map((exp, i) => (
                  <div key={i} className="rounded-lg border border-border-subtle bg-surface p-3 space-y-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="text-xs font-bold text-navy">
                        {exp.position || "Vị trí chuyên môn"}
                        {exp.companyName ? ` · ${exp.companyName}` : ""}
                      </p>
                      <span className="text-[11px] text-ink-muted">
                        {formatDateRange(exp.startDate, exp.endDate, exp.isCurrent)}
                      </span>
                    </div>
                    {exp.description && (
                      <p className="text-xs text-ink-variant leading-relaxed whitespace-pre-line">{exp.description}</p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <EmptyText />
            )}
          </div>

          {/* Education */}
          <div className="rounded-xl border border-border-subtle bg-surface-low/60 p-3.5 space-y-2.5">
            <SectionHeading
              icon={<IconSchool size={13} />}
              title={`Học vấn (${viewData.educations?.length ?? 0})`}
            />
            {viewData.educations && viewData.educations.length > 0 ? (
              <div className="space-y-2">
                {viewData.educations.map((edu, i) => (
                  <div key={i} className="rounded-lg border border-border-subtle bg-surface p-3 space-y-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="text-xs font-bold text-navy">{edu.school || "Cơ sở đào tạo"}</p>
                      <span className="text-[11px] text-ink-muted">
                        {formatYearRange(edu.startYear, edu.endYear)}
                      </span>
                    </div>
                    {(edu.degree || edu.major) && (
                      <p className="text-xs text-ink-variant">
                        {[edu.degree, edu.major].filter(Boolean).join(" - ")}
                      </p>
                    )}
                    {edu.description && (
                      <p className="text-xs text-ink-muted whitespace-pre-line">{edu.description}</p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <EmptyText />
            )}
          </div>

          {/* Certificates */}
          <div className="rounded-xl border border-border-subtle bg-surface-low/60 p-3.5 space-y-2">
            <SectionHeading
              icon={<IconCertificate size={13} />}
              title={`Chứng chỉ (${certificates.length})`}
            />
            {certificates.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {certificates.map((cert, i) => (
                  <span
                    key={`${cert}-${i}`}
                    className="inline-flex items-center rounded-full border border-gold/30 bg-gold/10 px-2.5 py-0.5 text-[11px] font-semibold text-navy"
                  >
                    {cert}
                  </span>
                ))}
              </div>
            ) : (
              <EmptyText />
            )}
          </div>

          {/* Projects */}
          <div className="rounded-xl border border-border-subtle bg-surface-low/60 p-3.5 space-y-2.5">
            <SectionHeading
              icon={<IconCode size={13} />}
              title={`Dự án (${viewData.projects?.length ?? 0})`}
            />
            {viewData.projects && viewData.projects.length > 0 ? (
              <div className="space-y-2">
                {viewData.projects.map((proj, i) => (
                  <div key={i} className="rounded-lg border border-border-subtle bg-surface p-3 space-y-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="text-xs font-bold text-navy">
                        {proj.name}
                        {proj.role ? ` · ${proj.role}` : ""}
                      </p>
                      {proj.technologies && (
                        <span className="text-[11px] font-medium text-gold">{proj.technologies}</span>
                      )}
                    </div>
                    {proj.description && (
                      <p className="text-xs text-ink-variant leading-relaxed whitespace-pre-line">{proj.description}</p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <EmptyText />
            )}
          </div>
        </div>
      )}

      {/* EDIT MODE */}
      {isEditing && draft && (
        <div className="space-y-4">
          {/* Personal info */}
          <div className="rounded-xl border border-border-subtle bg-surface-low/60 p-3.5 space-y-2.5">
            <SectionHeading icon={<IconUser size={13} />} title="Thông tin cá nhân" />
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <label className="space-y-1 text-xs">
                <span className="text-ink-muted">Họ tên</span>
                <input
                  type="text"
                  value={draft.fullName}
                  onChange={(e) => setDraft({ ...draft, fullName: e.target.value })}
                  className="w-full rounded-lg border border-border-strong bg-surface px-2.5 py-1.5 text-xs text-ink outline-none focus:border-navy"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-ink-muted">Email</span>
                <input
                  type="email"
                  value={draft.email ?? ""}
                  onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                  className="w-full rounded-lg border border-border-strong bg-surface px-2.5 py-1.5 text-xs text-ink outline-none focus:border-navy"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-ink-muted">Số điện thoại</span>
                <input
                  type="text"
                  value={draft.phone ?? ""}
                  onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
                  className="w-full rounded-lg border border-border-strong bg-surface px-2.5 py-1.5 text-xs text-ink outline-none focus:border-navy"
                />
              </label>
            </div>
          </div>

          {/* Summary */}
          <div className="rounded-xl border border-border-subtle bg-surface-low/60 p-3.5 space-y-2">
            <SectionHeading icon={<IconInfoCircle size={13} />} title="Tóm tắt sự nghiệp" />
            <textarea
              rows={3}
              value={draft.summary ?? ""}
              onChange={(e) => setDraft({ ...draft, summary: e.target.value })}
              placeholder="Mô tả ngắn gọn kinh nghiệm và mục tiêu nghề nghiệp..."
              className="w-full rounded-lg border border-border-strong bg-surface px-3 py-2 text-xs text-ink outline-none focus:border-navy"
            />
          </div>

          {/* Skills */}
          <div className="rounded-xl border border-border-subtle bg-surface-low/60 p-3.5 space-y-2">
            <SectionHeading icon={<IconTags size={13} />} title="Kỹ năng" />
            <TagEditor
              items={draft.skills}
              placeholder="Nhập kỹ năng (vd: React, Docker) rồi nhấn Enter"
              onChange={(skills) => setDraft({ ...draft, skills })}
            />
          </div>

          {/* Experiences */}
          <div className="rounded-xl border border-border-subtle bg-surface-low/60 p-3.5 space-y-2.5">
            <SectionHeading
              icon={<IconBriefcase size={13} />}
              title="Kinh nghiệm làm việc"
              action={
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      experiences: [
                        ...draft.experiences,
                        {
                          companyName: "",
                          position: "",
                          startDate: new Date().toISOString().slice(0, 10),
                          endDate: "",
                          isCurrent: false,
                          description: "",
                        },
                      ],
                    })
                  }
                  className="inline-flex items-center gap-1 text-xs font-semibold text-navy hover:text-gold"
                >
                  <IconPlus size={13} /> Thêm kinh nghiệm
                </button>
              }
            />
            {draft.experiences.length === 0 && <EmptyText text="Chưa có kinh nghiệm nào." />}
            {draft.experiences.map((exp, idx) => (
              <div key={idx} className="rounded-lg border border-border-subtle bg-surface p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-ink-muted">Kinh nghiệm #{idx + 1}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        experiences: draft.experiences.filter((_, i) => i !== idx),
                      })
                    }
                    className="text-ink-muted hover:text-danger"
                    aria-label="Xóa kinh nghiệm"
                  >
                    <IconTrash size={14} />
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    placeholder="Vị trí (vd: Frontend Developer)"
                    value={exp.position ?? ""}
                    onChange={(e) => {
                      const next = [...draft.experiences];
                      next[idx] = { ...exp, position: e.target.value };
                      setDraft({ ...draft, experiences: next });
                    }}
                    className="rounded-lg border border-border-strong bg-surface px-2.5 py-1.5 text-xs outline-none focus:border-navy"
                  />
                  <input
                    type="text"
                    placeholder="Công ty"
                    value={exp.companyName}
                    onChange={(e) => {
                      const next = [...draft.experiences];
                      next[idx] = { ...exp, companyName: e.target.value };
                      setDraft({ ...draft, experiences: next });
                    }}
                    className="rounded-lg border border-border-strong bg-surface px-2.5 py-1.5 text-xs outline-none focus:border-navy"
                  />
                  <label className="space-y-0.5 text-[11px] text-ink-muted">
                    <span>Ngày bắt đầu *</span>
                    <input
                      type="date"
                      value={exp.startDate}
                      onChange={(e) => {
                        const next = [...draft.experiences];
                        next[idx] = { ...exp, startDate: e.target.value };
                        setDraft({ ...draft, experiences: next });
                      }}
                      className="w-full rounded-lg border border-border-strong bg-surface px-2.5 py-1.5 text-xs text-ink outline-none focus:border-navy"
                    />
                  </label>
                  <div className="space-y-0.5 text-[11px] text-ink-muted">
                    <span>Ngày kết thúc</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="date"
                        disabled={exp.isCurrent}
                        value={exp.isCurrent ? "" : (exp.endDate ?? "")}
                        onChange={(e) => {
                          const next = [...draft.experiences];
                          next[idx] = { ...exp, endDate: e.target.value };
                          setDraft({ ...draft, experiences: next });
                        }}
                        className="flex-1 rounded-lg border border-border-strong bg-surface px-2.5 py-1.5 text-xs text-ink outline-none focus:border-navy disabled:opacity-50"
                      />
                      <label className="inline-flex items-center gap-1 whitespace-nowrap text-xs text-ink">
                        <input
                          type="checkbox"
                          checked={exp.isCurrent}
                          onChange={(e) => {
                            const next = [...draft.experiences];
                            next[idx] = { ...exp, isCurrent: e.target.checked, endDate: "" };
                            setDraft({ ...draft, experiences: next });
                          }}
                        />
                        Hiện tại
                      </label>
                    </div>
                  </div>
                </div>
                <textarea
                  rows={2}
                  placeholder="Mô tả công việc và thành tựu đạt được..."
                  value={exp.description ?? ""}
                  onChange={(e) => {
                    const next = [...draft.experiences];
                    next[idx] = { ...exp, description: e.target.value };
                    setDraft({ ...draft, experiences: next });
                  }}
                  className="w-full rounded-lg border border-border-strong bg-surface px-2.5 py-1.5 text-xs outline-none focus:border-navy"
                />
              </div>
            ))}
          </div>

          {/* Education */}
          <div className="rounded-xl border border-border-subtle bg-surface-low/60 p-3.5 space-y-2.5">
            <SectionHeading
              icon={<IconSchool size={13} />}
              title="Học vấn"
              action={
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      educations: [
                        ...draft.educations,
                        { school: "", degree: "", major: "", startYear: null, endYear: null, description: "" },
                      ],
                    })
                  }
                  className="inline-flex items-center gap-1 text-xs font-semibold text-navy hover:text-gold"
                >
                  <IconPlus size={13} /> Thêm học vấn
                </button>
              }
            />
            {draft.educations.length === 0 && <EmptyText text="Chưa có thông tin học vấn." />}
            {draft.educations.map((edu, idx) => (
              <div key={idx} className="rounded-lg border border-border-subtle bg-surface p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-ink-muted">Học vấn #{idx + 1}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        educations: draft.educations.filter((_, i) => i !== idx),
                      })
                    }
                    className="text-ink-muted hover:text-danger"
                    aria-label="Xóa học vấn"
                  >
                    <IconTrash size={14} />
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    placeholder="Trường / Cơ sở đào tạo"
                    value={edu.school}
                    onChange={(e) => {
                      const next = [...draft.educations];
                      next[idx] = { ...edu, school: e.target.value };
                      setDraft({ ...draft, educations: next });
                    }}
                    className="rounded-lg border border-border-strong bg-surface px-2.5 py-1.5 text-xs outline-none focus:border-navy"
                  />
                  <input
                    type="text"
                    placeholder="Bằng cấp (vd: Cử nhân, Kỹ sư)"
                    value={edu.degree ?? ""}
                    onChange={(e) => {
                      const next = [...draft.educations];
                      next[idx] = { ...edu, degree: e.target.value };
                      setDraft({ ...draft, educations: next });
                    }}
                    className="rounded-lg border border-border-strong bg-surface px-2.5 py-1.5 text-xs outline-none focus:border-navy"
                  />
                  <input
                    type="text"
                    placeholder="Chuyên ngành"
                    value={edu.major ?? ""}
                    onChange={(e) => {
                      const next = [...draft.educations];
                      next[idx] = { ...edu, major: e.target.value };
                      setDraft({ ...draft, educations: next });
                    }}
                    className="rounded-lg border border-border-strong bg-surface px-2.5 py-1.5 text-xs outline-none focus:border-navy"
                  />
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      placeholder="Năm bắt đầu"
                      value={edu.startYear ?? ""}
                      onChange={(e) => {
                        const next = [...draft.educations];
                        next[idx] = { ...edu, startYear: e.target.value ? Number(e.target.value) : null };
                        setDraft({ ...draft, educations: next });
                      }}
                      className="w-1/2 rounded-lg border border-border-strong bg-surface px-2.5 py-1.5 text-xs outline-none focus:border-navy"
                    />
                    <input
                      type="number"
                      placeholder="Năm tốt nghiệp"
                      value={edu.endYear ?? ""}
                      onChange={(e) => {
                        const next = [...draft.educations];
                        next[idx] = { ...edu, endYear: e.target.value ? Number(e.target.value) : null };
                        setDraft({ ...draft, educations: next });
                      }}
                      className="w-1/2 rounded-lg border border-border-strong bg-surface px-2.5 py-1.5 text-xs outline-none focus:border-navy"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Certificates */}
          <div className="rounded-xl border border-border-subtle bg-surface-low/60 p-3.5 space-y-2">
            <SectionHeading icon={<IconCertificate size={13} />} title="Chứng chỉ" />
            <TagEditor
              items={draft.certificates ?? []}
              placeholder="Nhập tên chứng chỉ (vd: AWS Cloud Practitioner) rồi nhấn Enter"
              onChange={(certificates) => setDraft({ ...draft, certificates })}
            />
          </div>

          {/* Projects */}
          <div className="rounded-xl border border-border-subtle bg-surface-low/60 p-3.5 space-y-2.5">
            <SectionHeading
              icon={<IconCode size={13} />}
              title="Dự án"
              action={
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      projects: [
                        ...draft.projects,
                        { name: "", role: "", isCurrent: false, description: "", technologies: "" },
                      ],
                    })
                  }
                  className="inline-flex items-center gap-1 text-xs font-semibold text-navy hover:text-gold"
                >
                  <IconPlus size={13} /> Thêm dự án
                </button>
              }
            />
            {draft.projects.length === 0 && <EmptyText text="Chưa có dự án nào." />}
            {draft.projects.map((proj, idx) => (
              <div key={idx} className="rounded-lg border border-border-subtle bg-surface p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-ink-muted">Dự án #{idx + 1}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        projects: draft.projects.filter((_, i) => i !== idx),
                      })
                    }
                    className="text-ink-muted hover:text-danger"
                    aria-label="Xóa dự án"
                  >
                    <IconTrash size={14} />
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    placeholder="Tên dự án"
                    value={proj.name}
                    onChange={(e) => {
                      const next = [...draft.projects];
                      next[idx] = { ...proj, name: e.target.value };
                      setDraft({ ...draft, projects: next });
                    }}
                    className="rounded-lg border border-border-strong bg-surface px-2.5 py-1.5 text-xs outline-none focus:border-navy"
                  />
                  <input
                    type="text"
                    placeholder="Công nghệ sử dụng (vd: React, .NET)"
                    value={proj.technologies ?? ""}
                    onChange={(e) => {
                      const next = [...draft.projects];
                      next[idx] = { ...proj, technologies: e.target.value };
                      setDraft({ ...draft, projects: next });
                    }}
                    className="rounded-lg border border-border-strong bg-surface px-2.5 py-1.5 text-xs outline-none focus:border-navy"
                  />
                </div>
                <textarea
                  rows={2}
                  placeholder="Mô tả vai trò và kết quả dự án..."
                  value={proj.description ?? ""}
                  onChange={(e) => {
                    const next = [...draft.projects];
                    next[idx] = { ...proj, description: e.target.value };
                    setDraft({ ...draft, projects: next });
                  }}
                  className="w-full rounded-lg border border-border-strong bg-surface px-2.5 py-1.5 text-xs outline-none focus:border-navy"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Footer note */}
      <div className="flex items-start gap-2 rounded-lg border border-border-subtle bg-surface-low p-3">
        <IconInfoCircle size={14} className="text-ink-muted mt-0.5 shrink-0" />
        <p className="text-[11px] text-ink-muted leading-relaxed">
          Sau khi chỉnh sửa dữ liệu trích xuất và lưu lại, hãy mở mục &quot;Xem điểm đánh giá&quot; và bấm &quot;Chấm lại&quot; để cập nhật điểm CV và kết quả gợi ý việc làm.
        </p>
      </div>
    </div>
  );
}
