import { Head, useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    Camera,
    CheckCircle2,
    Cpu,
    FileImage,
    Frown,
    RotateCcw,
    Search,
    Smile,
    X,
    Upload,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { analyze } from '@/actions/App/Http/Controllers/UploadTorController';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { uploadTor } from '@/routes';

const allowedMimeTypes = ['image/jpeg', 'image/png'];
const maxFileSize = 10 * 1024 * 1024;
const defaultModelKey = 'efficientnet_b0_topk' as const;
const modelThresholds: Record<ModelKey, number> = {
    efficientnet_b0_topk: 0.8,
};
const signaturePickerSlots = [
    {
        key: 'sig1_prepared_by',
        label: '1st Signatory - Left',
    },
    {
        key: 'sig2_checked_by',
        label: '2nd Signatory - Center',
    },
    {
        key: 'sig3_certified_by',
        label: '3rd Signatory - Right',
    },
] as const;
const analysisStages = [
    'Preprocessing document image',
    'Extracting document features',
    'Preparing preprocessed image',
] as const;

type StepStatus = 'active' | 'complete' | 'inactive';

type TorAnalysisResult = {
    id: number;
    model_key: ModelKey;
    model_label: string;
    forgery_confidence: number;
    verdict: string;
    detected_indicators: string[];
    preprocessed_image_url: string | null;
    model_result?: ModelResult | null;
    signature_verification: SignatureVerification | null;
};

type ModelResult = {
    label?: string | null;
    score?: number | null;
    model_threshold?: number | null;
    threshold?: number | null;
    roi_scores?: Record<string, RoiScoreValue> | null;
    top_roi?: string | null;
    top_roi_score?: number | null;
    ocr?: OcrResult | null;
    degree_extraction?: OcrResult | null;
};

type RoiScoreValue =
    | number
    | {
          n_patches?: number;
          [key: string]: number | undefined;
      };

type OcrResult = {
    degree?: string | null;
    title?: string | null;
    course?: string | null;
    program_match?: ProgramMatch | null;
    message?: string | null;
};

type ProgramMatch = {
    matched: boolean;
    normalized_degree: string;
    program: {
        id: number;
        campus: string;
        college: string;
        program_level: string;
        degree: string;
        specialization: string | null;
        display_name: string;
    } | null;
};

type SignatureVerification = {
    success: boolean;
    threshold: number;
    signatures: SignatureResult[];
    error: string;
};

type SignatureResult = {
    slot: string;
    label: string;
    best_match_id: string | null;
    best_match_name: string | null;
    distance: number | null;
    score?: number | null;
    verdict?: string | null;
    status?: string | null;
    reason?: string | null;
    message?: string | null;
    signature_detected?: boolean;
    is_match: boolean;
    model_inference_ran?: boolean;
    presence?: {
        passed: boolean;
        reason: string;
        ink_pixels: number;
        ink_ratio: number;
        max_component_area: number;
        signature_like_components: number;
    };
    ink_pixels: number;
    bbox_xywh: number[];
    band_crop_url?: string | null;
    ink_mask_url?: string | null;
    error?: string;
};

type Props = {
    latestAnalysis: TorAnalysisResult | null;
    signaturePersonnel: SignaturePersonnelBySlot;
};

type UploadForm = {
    tor_file: File | null;
    model_key: ModelKey;
    expected_signatures: ExpectedSignatures;
};

type ModelKey = typeof defaultModelKey;
type SignatureSlot = (typeof signaturePickerSlots)[number]['key'];
type ExpectedSignatures = Record<SignatureSlot, string>;
type SignaturePersonnelOption = {
    id: string;
    name: string;
};
type SignaturePersonnelBySlot = Record<
    SignatureSlot,
    SignaturePersonnelOption[]
>;

interface StepIndicatorProps {
    number: number;
    label: string;
    status: StepStatus;
}

function StepIndicator({ number, label, status }: StepIndicatorProps) {
    const isActive = status === 'active';
    const isComplete = status === 'complete';

    return (
        <div
            aria-current={isActive ? 'step' : undefined}
            className={`flex shrink-0 items-center justify-center gap-1.5 rounded-full px-1.5 py-1 text-xs sm:gap-2 sm:px-3 ${
                isActive
                    ? 'bg-accent text-accent-foreground'
                    : 'text-muted-foreground'
            }`}
        >
            <span
                className={`grid size-5 shrink-0 place-items-center rounded-full text-[10px] font-bold ${
                    isComplete
                        ? 'bg-emerald-700 text-white'
                        : isActive
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-secondary text-secondary-foreground'
                }`}
            >
                {number}
            </span>
            <span className={isActive ? 'font-semibold' : undefined}>
                {label}
            </span>
        </div>
    );
}

interface UploadAreaProps {
    isDragOver: boolean;
    onDragOver: (e: React.DragEvent) => void;
    onDragLeave: (e: React.DragEvent) => void;
    onDrop: (e: React.DragEvent) => void;
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

function UploadArea({
    isDragOver,
    onDragOver,
    onDragLeave,
    onDrop,
    onChange,
}: UploadAreaProps) {
    return (
        <label
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
            onDrop={onDrop}
            className={`flex cursor-pointer flex-col items-center gap-4 rounded-xl border-2 border-dashed px-5 py-10 transition-colors focus-within:ring-2 focus-within:ring-ring/50 ${
                isDragOver
                    ? 'border-ring bg-accent'
                    : 'border-input bg-muted hover:border-ring'
            }`}
        >
            <div className="grid size-11 place-items-center rounded-lg bg-accent">
                <Upload className="h-5 w-5 text-accent-foreground" />
            </div>
            <div className="flex flex-col items-center gap-1 text-center">
                <p className="text-sm font-bold text-foreground">
                    Click to upload or drag and drop
                </p>
                <p className="text-sm text-muted-foreground">
                    Upload a clear, complete scan of the TOR
                </p>
                <div className="mt-1 flex gap-1.5 text-xs text-muted-foreground">
                    <span>JPG</span>
                    <span>&middot;</span>
                    <span>PNG</span>
                    <span>&middot;</span>
                    <span>Max 10 MB</span>
                </div>
            </div>
            <input
                type="file"
                accept="image/jpeg,image/png"
                onChange={onChange}
                className="sr-only"
            />
        </label>
    );
}

function SignaturePicker({
    personnel,
    value,
    onChange,
}: {
    personnel: SignaturePersonnelBySlot;
    value: ExpectedSignatures;
    onChange: (slot: SignatureSlot, signerId: string) => void;
}) {
    return (
        <div className="flex w-full flex-col overflow-hidden rounded-lg border border-border">
            <div className="flex flex-col gap-1.5 bg-accent p-4">
                <h3 className="text-sm font-bold text-accent-foreground">
                    Identify Signatories
                </h3>
                <p className="text-xs text-muted-foreground">
                    Select the signatories in the footer from left to right
                </p>
            </div>
            <div className="grid gap-4 border-t bg-muted p-4 sm:grid-cols-3">
                {signaturePickerSlots.map((slot) => (
                    <label
                        key={slot.key}
                        className="flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-foreground"
                    >
                        <span>{slot.label}</span>
                        <select
                            value={value[slot.key]}
                            onChange={(event) =>
                                onChange(slot.key, event.currentTarget.value)
                            }
                            className="h-10 w-full rounded-md border border-input bg-card px-2 text-sm font-normal outline-none focus:border-ring focus:ring-2 focus:ring-ring/30"
                        >
                            {(personnel[slot.key] ?? []).map((person) => (
                                <option key={person.id} value={person.id}>
                                    {person.name}
                                </option>
                            ))}
                        </select>
                    </label>
                ))}
            </div>
        </div>
    );
}

function SectionBox({
    title,
    description,
    children,
}: {
    title: string;
    description: string;
    children: React.ReactNode;
}) {
    return (
        <section className="overflow-hidden rounded-xl border bg-card shadow-xs">
            <div className="flex flex-col gap-1 border-b p-5">
                <h2 className="text-base font-bold text-foreground">{title}</h2>
                <p className="text-sm text-muted-foreground">{description}</p>
            </div>
            <div className="p-5">{children}</div>
        </section>
    );
}

function ConfidenceBar({
    label,
    value,
    color,
}: {
    label: string;
    value: number;
    color: string;
}) {
    const width = `${Math.max(0, Math.min(100, value))}%`;

    return (
        <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-[10px]">
                <span className="text-muted-foreground">{label}</span>
                <span className="font-mono font-bold text-accent-foreground">
                    {formatRawNumber(value)}%
                </span>
            </div>
            <div className="h-[5px] overflow-hidden rounded-full bg-secondary">
                <div
                    className="h-full rounded-full"
                    style={{ width, backgroundColor: color }}
                />
            </div>
        </div>
    );
}

function ResultsPanel({ result }: { result: TorAnalysisResult }) {
    const ocrResult =
        result.model_result?.degree_extraction ?? result.model_result?.ocr;
    const isAuthentic = result.verdict === 'Likely Authentic';
    const roiScores = result.model_result?.roi_scores ?? {};
    const documentScore = clampScore(
        result.model_result?.score ?? result.forgery_confidence / 100,
    );
    const topRoi = result.model_result?.top_roi ?? null;
    const topRoiScore = clampScore(
        result.model_result?.top_roi_score ??
            (topRoi ? roiScoreValue(roiScores[topRoi] ?? 0) : 0),
    );

    return (
        <div className="flex flex-col gap-3">
            <SectionBox
                title="Verdict & Document Suspiciousness"
                description="The whole-document score comes from the highest 5 patch scores across header, body, and footer."
            >
                <div className="flex flex-col items-center gap-4">
                    {result.preprocessed_image_url ? (
                        <img
                            src={result.preprocessed_image_url}
                            alt="Analyzed TOR document"
                            className="max-h-[32rem] w-full max-w-[278px] rounded-sm object-contain"
                        />
                    ) : (
                        <div className="flex h-72 w-full max-w-[278px] items-center justify-center rounded-md border border-dashed border-input bg-muted text-center text-[10px] text-muted-foreground">
                            Processed TOR preview will appear here when the
                            model pipeline returns one.
                        </div>
                    )}

                    <div
                        className={`flex w-full items-center gap-4 rounded-lg border p-5 ${
                            isAuthentic
                                ? 'border-emerald-300 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/40'
                                : 'border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/40'
                        }`}
                    >
                        <div
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 ${
                                isAuthentic
                                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300'
                                    : 'border-red-300 text-accent-foreground dark:border-red-900'
                            }`}
                        >
                            {isAuthentic ? (
                                <Smile className="h-6 w-6" strokeWidth={1.8} />
                            ) : (
                                <Frown className="h-6 w-6" />
                            )}
                        </div>
                        <div className="flex min-w-0 flex-col justify-center gap-2.5">
                            <h3
                                className={`text-sm leading-none font-bold ${
                                    isAuthentic
                                        ? 'text-emerald-800 dark:text-emerald-300'
                                        : 'text-accent-foreground'
                                }`}
                            >
                                {result.verdict}
                            </h3>
                            <div className="flex flex-wrap items-center gap-2 font-mono text-[7px] leading-none text-muted-foreground">
                                <span>High-confidence detection</span>
                                <span>&middot;</span>
                                <span>Human review recommended</span>
                            </div>
                        </div>
                    </div>

                    <div className="flex w-full items-center gap-3 rounded-lg border border-border bg-muted p-4">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-accent text-accent-foreground">
                            <Cpu className="h-4 w-4" />
                        </div>
                        <div className="flex min-w-0 flex-col gap-1">
                            <span className="text-[8px] font-bold text-muted-foreground uppercase">
                                Detection model
                            </span>
                            <span className="truncate text-[10px] font-bold text-foreground">
                                {result.model_label}
                            </span>
                        </div>
                    </div>

                    <ConfidenceBar
                        label="Document suspiciousness"
                        value={documentScore * 100}
                        color="#9a0000"
                    />

                    <div className="flex w-full flex-col gap-2 rounded-lg border border-border bg-card p-4">
                        <div className="flex items-center justify-between gap-3">
                            <div className="flex flex-col gap-1">
                                <span className="text-[8px] font-bold text-muted-foreground uppercase">
                                    Most suspicious region
                                </span>
                                <span className="text-[10px] font-bold text-foreground">
                                    {topRoi
                                        ? topRoi.replaceAll('_', ' ')
                                        : 'Unavailable'}
                                </span>
                            </div>
                            <span className="font-mono text-sm font-bold text-accent-foreground">
                                {formatRawNumber(topRoiScore * 100)}%
                            </span>
                        </div>
                        <p className="text-[8px] leading-snug text-muted-foreground">
                            This is the ROI with the highest top5 mean, so it is
                            the strongest contributor to the document score.
                        </p>
                    </div>
                </div>
            </SectionBox>

            <SectionBox
                title="Score Breakdown"
                description="Patch-based classification per document region"
            >
                <ScoreBreakdown result={result} />
            </SectionBox>

            <SectionBox
                title="Signature Integrity Check"
                description="Footer signatures analyzed individually."
            >
                <SignatureVerificationPanel
                    verification={result.signature_verification}
                />
            </SectionBox>

            <SectionBox
                title="OCR - Degree Extraction"
                description="Text extracted from the header region of the TOR"
            >
                <OcrDegreePanel ocr={ocrResult} />
            </SectionBox>
        </div>
    );
}

function ScoreBreakdown({ result }: { result: TorAnalysisResult }) {
    const PLOT_HEIGHT = 100;

    const roiScores = result.model_result?.roi_scores ?? {};
    const topRoi = result.model_result?.top_roi ?? null;
    const threshold = clampScore(
        result.model_result?.model_threshold ??
            result.model_result?.threshold ??
            modelThresholds[result.model_key] ??
            modelThresholds[defaultModelKey],
    );

    const thresholdLineTop = `${(1 - threshold) * PLOT_HEIGHT}px`;

    const rows = ['header', 'body', 'footer'].map((region) => {
        const score = clampScore(roiScoreValue(roiScores[region] ?? 0));
        const isForged = score >= threshold;
        const excess = Math.max(0, score - threshold);

        return {
            region,
            score,
            isForged,
            excess,
            isTopRoi: region === topRoi,
        };
    });

    const barStyles: Record<
        string,
        { bg: string; border: string; text: string }
    > = {
        header: { bg: '#eaedff', border: '#6377eb', text: '#576ad6' },
        body: { bg: '#e8ffcc', border: '#78d750', text: '#58983c' },
        footer: { bg: '#ffeaea', border: '#d34040', text: '#d34040' },
    };

    return (
        <div className="flex flex-col gap-7">
            <div className="flex flex-col gap-2 rounded-lg border border-border bg-muted p-4 text-[10px] text-muted-foreground">
                <span className="text-[8px] font-bold text-muted-foreground uppercase">
                    ROI explanation
                </span>
                <span>
                    The region with the highest top5 mean is the most suspicious
                    part of the TOR and the strongest clue for the
                    whole-document score.
                </span>
            </div>

            <div className="grid w-full grid-cols-[auto_minmax(0,1fr)] items-start">
                <div className="flex items-start gap-1.5">
                    <div className="flex h-[100px] flex-col justify-between text-center font-mono text-[8px] text-muted-foreground">
                        {['1.0', '0.8', '0.6', '0.4', '0.2', '0.0'].map(
                            (tick) => (
                                <span key={tick}>{tick}</span>
                            ),
                        )}
                    </div>

                    <div className="h-[100px] w-px bg-[#808080]" />
                </div>

                <div className="relative min-w-0">
                    <div className="relative flex h-[100px] items-end justify-between px-6">
                        {rows.map((row) => {
                            const style = barStyles[row.region];
                            const barHeight = row.score * PLOT_HEIGHT;

                            return (
                                <div
                                    key={row.region}
                                    className="relative flex h-full w-[52px] items-end justify-center"
                                >
                                    <span
                                        className="absolute -translate-y-1 font-mono text-[8px] text-muted-foreground"
                                        style={{ bottom: `${barHeight}px` }}
                                    >
                                        {formatRawNumber(row.score)}
                                    </span>

                                    <div
                                        className="w-[52px] rounded-t"
                                        style={{
                                            height: `${barHeight}px`,
                                            backgroundColor: style.bg,
                                            borderColor: style.border,
                                            borderWidth: row.score > 0 ? 1 : 0,
                                        }}
                                    />
                                </div>
                            );
                        })}
                    </div>

                    <div className="h-px w-full bg-[#808080]" />

                    <div
                        className="absolute left-0 h-px w-full border-t border-dashed border-ring"
                        style={{ top: thresholdLineTop }}
                    />

                    <span className="absolute -top-3 right-0 font-mono text-[6px] text-foreground">
                        threshold: {formatRawNumber(threshold)}
                    </span>
                </div>

                <div />

                <div className="mt-2 flex justify-between px-7 text-[6px] text-muted-foreground">
                    <span>HEADER</span>
                    <span>BODY</span>
                    <span>FOOTER</span>
                </div>
            </div>

            <div className="overflow-hidden rounded border border-input text-[8px]">
                <div className="grid grid-cols-[52px_78px_minmax(0,1fr)] bg-secondary text-[6px] font-bold text-muted-foreground">
                    <div className="px-2 py-1">REGION</div>
                    <div className="px-2 py-1">THRESHOLD</div>
                    <div className="px-2 py-1">INSIGHT</div>
                </div>

                {rows.map((row) => (
                    <div
                        key={row.region}
                        className="grid min-h-8 grid-cols-[52px_78px_minmax(0,1fr)] items-center border-t border-input bg-card"
                    >
                        <div className="px-2 py-1">
                            <RegionBadge region={row.region} />
                        </div>

                        <div className="px-2 py-1">
                            <VerdictBadge isForged={row.isForged} />
                        </div>

                        <div className="px-2 py-1 text-muted-foreground">
                            {row.isTopRoi
                                ? `Most suspicious region. Top5 mean is ${formatRawNumber(row.score)}.`
                                : row.isForged
                                  ? `Above threshold by ${formatRawNumber(row.excess)}.`
                                  : 'Below threshold for the document score.'}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}

function RegionBadge({ region }: { region: string }) {
    const styles: Record<string, string> = {
        header: 'border-indigo-200 bg-indigo-50 text-indigo-800 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-300',
        body: 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300',
        footer: 'border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300',
    };

    return (
        <span
            className={`inline-flex rounded-full border px-1 py-0.5 text-[8px] font-bold capitalize ${styles[region]}`}
        >
            {region}
        </span>
    );
}

function VerdictBadge({ isForged }: { isForged: boolean }) {
    return (
        <span
            className={`inline-flex rounded-full border px-1 py-0.5 text-[8px] font-bold ${
                isForged
                    ? 'border-red-300 bg-accent text-accent-foreground dark:border-red-900'
                    : 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300'
            }`}
        >
            {isForged ? 'Above threshold' : 'Below threshold'}
        </span>
    );
}

function SignatureVerificationPanel({
    verification,
}: {
    verification: SignatureVerification | null;
}) {
    if (!verification) {
        return (
            <div className="flex h-24 items-center justify-center rounded-md border border-dashed border-input bg-muted text-[10px] text-muted-foreground">
                Signature verification will appear here when the model pipeline
                returns it.
            </div>
        );
    }

    if (!verification.success) {
        return (
            <div className="flex gap-2 rounded-md border border-red-300 bg-accent p-4 text-[10px] text-accent-foreground dark:border-red-900">
                <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                <span>
                    {verification.error ||
                        'Signature verification could not be completed.'}
                </span>
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-4">
            {verification.signatures.map((signature, index) => (
                <SignatureResultCard
                    key={signature.slot}
                    signature={signature}
                    index={index}
                />
            ))}
        </div>
    );
}

function SignatureResultCard({
    signature,
    index,
}: {
    signature: SignatureResult;
    index: number;
}) {
    const score = signature.score ?? null;
    const signatureImageUrl = signature.ink_mask_url ?? signature.band_crop_url;
    const isGenuine = signature.is_match || signature.verdict === 'GENUINE';
    const needsReview = signature.verdict === 'NEEDS MANUAL REVIEW';
    const isInvalid =
        signature.verdict === 'INVALID' || signature.status === 'INVALID';
    const scoreLabel = formatRawNumber(score);
    const verdictLabel = isGenuine
        ? 'Likely Authentic'
        : isInvalid
          ? 'Invalid'
          : needsReview
            ? 'Manual Review'
            : 'Suspicious';
    const cardClass = isGenuine
        ? 'border-emerald-300 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/40'
        : isInvalid
          ? 'border-input bg-muted'
          : needsReview
            ? 'border-amber-300 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/40'
            : 'border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/40';
    const verdictClass = isGenuine
        ? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300'
        : isInvalid
          ? 'bg-secondary text-muted-foreground'
          : needsReview
            ? 'bg-amber-100 dark:bg-amber-900/50 text-amber-900 dark:text-amber-300'
            : 'bg-red-100 dark:bg-red-900/50 text-accent-foreground';
    const scoreClass = isGenuine
        ? 'text-emerald-800 dark:text-emerald-300'
        : isInvalid
          ? 'text-muted-foreground'
          : needsReview
            ? 'text-amber-900 dark:text-amber-300'
            : 'text-accent-foreground';

    return (
        <div
            className={`flex flex-col items-center gap-3 rounded-lg border px-5 py-6 ${cardClass}`}
        >
            <div className="flex h-32 w-full max-w-[226px] items-center justify-center overflow-hidden rounded bg-black">
                {signatureImageUrl ? (
                    <img
                        src={signatureImageUrl}
                        alt={`${signature.label} extracted signature`}
                        className="h-full w-full object-contain"
                    />
                ) : (
                    <span className="text-[8px] text-[#b0b0b0]">
                        No signature image
                    </span>
                )}
            </div>

            <div className="flex w-full flex-col gap-2">
                <h3 className="text-[10px] font-bold text-muted-foreground">
                    Extracted Signature {index + 1}
                </h3>
                <div className="flex items-center justify-between gap-3">
                    <span
                        className={`font-mono text-base font-bold ${scoreClass}`}
                    >
                        {scoreLabel}
                    </span>
                    <span className={`px-1 text-base ${verdictClass}`}>
                        {verdictLabel}
                    </span>
                </div>
                <p className="text-[8px] text-muted-foreground">
                    {signature.best_match_name ?? 'No reference match'}
                    {signature.distance !== null
                        ? ` · distance ${formatRawNumber(signature.distance)}`
                        : ''}
                </p>
                {(signature.message || signature.error) && (
                    <p className="text-[8px] text-accent-foreground">
                        {signature.message ?? signature.error}
                    </p>
                )}
            </div>
        </div>
    );
}

function OcrDegreePanel({ ocr }: { ocr?: OcrResult | null }) {
    const degree = ocr?.degree ?? ocr?.title ?? ocr?.course ?? 'Unavailable';
    const hasMatch = ocr?.program_match?.matched === true;
    const wasChecked =
        ocr?.program_match !== null && ocr?.program_match !== undefined;
    const message =
        hasMatch && ocr?.program_match?.program
            ? `Matches ${ocr.program_match.program.display_name}.`
            : wasChecked
              ? 'Does not match any USeP Program List.'
              : (ocr?.message ?? 'Program match was not checked.');

    return (
        <div className="flex flex-col gap-3 rounded border border-input bg-muted p-3">
            <div className="flex flex-col gap-1.5">
                <span className="text-[8px] font-bold text-muted-foreground">
                    DEGREE/TITLE/COURSE
                </span>
                <span className="font-mono text-xs font-bold text-foreground">
                    {degree}
                </span>
            </div>
            <div
                className={`flex h-[22px] items-center rounded-full border px-3 text-[8px] font-bold ${
                    hasMatch
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300'
                        : wasChecked
                          ? 'border-red-300 bg-accent text-accent-foreground dark:border-red-900'
                          : 'border-input bg-card text-muted-foreground'
                }`}
            >
                {message}
            </div>
        </div>
    );
}

function clampScore(value: number) {
    return Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
}

function roiScoreValue(value: RoiScoreValue) {
    if (typeof value === 'number') {
        return value;
    }

    if (Number.isFinite(value.top5_mean)) {
        return value.top5_mean ?? 0;
    }

    const topKMeanKey = Object.keys(value).find((key) =>
        /^top\d+_mean$/.test(key),
    );

    if (topKMeanKey && Number.isFinite(value[topKMeanKey])) {
        return value[topKMeanKey] ?? 0;
    }

    return 0;
}

function formatRawNumber(value: number | null | undefined) {
    return typeof value === 'number' && Number.isFinite(value)
        ? String(value)
        : 'N/A';
}

export default function UploadTor({
    latestAnalysis,
    signaturePersonnel,
}: Props) {
    const defaultExpectedSignatures = signaturePickerSlots.reduce(
        (defaults, slot) => ({
            ...defaults,
            [slot.key]: signaturePersonnel[slot.key]?.[0]?.id ?? '',
        }),
        {} as ExpectedSignatures,
    );
    const [isDragOver, setIsDragOver] = useState(false);
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [clientError, setClientError] = useState<string | null>(null);
    const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
    const [cameraError, setCameraError] = useState<string | null>(null);
    const [isSubmittingAnalysis, setIsSubmittingAnalysis] = useState(false);
    const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(
        latestAnalysis ? 3 : 1,
    );
    const [analysisStageIndex, setAnalysisStageIndex] = useState(0);
    const stageTimers = useRef<number[]>([]);
    const videoRef = useRef<HTMLVideoElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);

    const { data, setData, post, processing, errors, clearErrors, reset } =
        useForm<UploadForm>({
            tor_file: null,
            model_key: defaultModelKey,
            expected_signatures: { ...defaultExpectedSignatures },
        });

    const clearStageTimers = () => {
        stageTimers.current.forEach((timer) => window.clearTimeout(timer));
        stageTimers.current = [];
    };

    useEffect(
        () => () => {
            stageTimers.current.forEach((timer) => window.clearTimeout(timer));
            stageTimers.current = [];
        },
        [],
    );

    useEffect(() => {
        if (!cameraStream) {
            return;
        }

        const video = videoRef.current;

        if (video) {
            video.srcObject = cameraStream;
        }

        return () => {
            cameraStream.getTracks().forEach((track) => track.stop());

            if (video) {
                video.srcObject = null;
            }
        };
    }, [cameraStream]);

    const validateFile = (file: File): string | null => {
        if (!allowedMimeTypes.includes(file.type)) {
            return 'Upload a JPG or PNG image.';
        }

        if (file.size > maxFileSize) {
            return 'Upload an image smaller than 10 MB.';
        }

        return null;
    };

    const stopCamera = () => {
        setCameraStream(null);
    };

    const acceptFile = (file: File) => {
        const validationError = validateFile(file);

        if (validationError) {
            setSelectedFile(null);
            setData('tor_file', null);
            setClientError(validationError);

            return;
        }

        setSelectedFile(file);
        setData('tor_file', file);
        setClientError(null);
        setCameraError(null);
        stopCamera();
        clearErrors('tor_file');
        setCurrentStep(1);
    };

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragOver(true);
    };

    const handleDragLeave = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragOver(false);
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragOver(false);

        const file = e.dataTransfer.files.item(0);

        if (file) {
            acceptFile(file);
        }
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.currentTarget.files?.item(0);

        if (file) {
            acceptFile(file);
        }
    };

    const handleStartCamera = async () => {
        setCameraError(null);

        if (!navigator.mediaDevices?.getUserMedia) {
            setCameraError('Camera capture is not supported in this browser.');

            return;
        }

        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                audio: false,
                video: {
                    facingMode: { ideal: 'environment' },
                },
            });

            setCameraStream(stream);
        } catch {
            setCameraError(
                'Camera access was blocked. Allow camera permission and try again.',
            );
        }
    };

    const handleCapturePhoto = () => {
        const video = videoRef.current;
        const canvas = canvasRef.current;

        if (!video || !canvas || !video.videoWidth || !video.videoHeight) {
            setCameraError('Camera is still starting. Try again in a moment.');

            return;
        }

        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;

        const context = canvas.getContext('2d');

        if (!context) {
            setCameraError('Could not capture the camera image.');

            return;
        }

        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(
            (blob) => {
                if (!blob) {
                    setCameraError('Could not save the captured image.');

                    return;
                }

                acceptFile(
                    new File([blob], `tor-camera-${Date.now()}.jpg`, {
                        type: 'image/jpeg',
                    }),
                );
            },
            'image/jpeg',
            0.92,
        );
    };

    const startStageProgress = () => {
        clearStageTimers();
        setAnalysisStageIndex(0);

        analysisStages.slice(1).forEach((_, index) => {
            const timer = window.setTimeout(
                () => {
                    setAnalysisStageIndex(index + 1);
                },
                (index + 1) * 700,
            );

            stageTimers.current.push(timer);
        });
    };

    const handleRunAnalysis = () => {
        if (processing || isSubmittingAnalysis) {
            return;
        }

        if (!data.tor_file) {
            setClientError('Upload a TOR image before running analysis.');

            return;
        }

        setIsSubmittingAnalysis(true);
        post(analyze.url(), {
            forceFormData: true,
            preserveScroll: true,
            onStart: () => {
                setCurrentStep(2);
                startStageProgress();
            },
            onSuccess: () => {
                clearStageTimers();
                setCurrentStep(3);
                setSelectedFile(null);
                reset('tor_file');
            },
            onError: () => {
                clearStageTimers();
                setCurrentStep(1);
            },
            onFinish: () => {
                setIsSubmittingAnalysis(false);
            },
        });
    };

    const handleExpectedSignatureChange = (
        slot: SignatureSlot,
        signerId: string,
    ) => {
        setData('expected_signatures', {
            ...data.expected_signatures,
            [slot]: signerId,
        });
        clearErrors(`expected_signatures.${slot}`);
    };

    const handleReset = () => {
        clearStageTimers();
        setCurrentStep(1);
        setSelectedFile(null);
        setClientError(null);
        setCameraError(null);
        setIsSubmittingAnalysis(false);
        stopCamera();
        setData({
            tor_file: null,
            model_key: defaultModelKey,
            expected_signatures: { ...defaultExpectedSignatures },
        });
    };

    return (
        <>
            <Head title="Upload Transcript of Records" />
            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 px-4 py-6 sm:px-6 sm:py-8">
                <div className="space-y-1.5">
                    <h1 className="text-2xl font-bold tracking-tight text-accent-foreground sm:text-3xl">
                        Upload Transcript of Records
                    </h1>
                    {currentStep !== 3 && (
                        <p className="max-w-2xl text-sm text-muted-foreground">
                            Upload the TOR image for deep learning forgery
                            analysis. The uploaded file is discarded after
                            processing.
                        </p>
                    )}
                </div>

                <div
                    aria-label="Analysis progress"
                    role="group"
                    className="flex items-center gap-1 rounded-xl border bg-card px-2 py-2 shadow-xs sm:gap-3 sm:px-4"
                >
                    <StepIndicator
                        number={1}
                        label="Upload TOR"
                        status={
                            currentStep === 1
                                ? 'active'
                                : currentStep > 1
                                  ? 'complete'
                                  : 'inactive'
                        }
                    />
                    <div
                        className={`h-px flex-1 ${currentStep > 1 ? 'bg-emerald-600' : 'bg-border'}`}
                    />
                    <StepIndicator
                        number={2}
                        label="Analyzing"
                        status={
                            currentStep === 2
                                ? 'active'
                                : currentStep > 2
                                  ? 'complete'
                                  : 'inactive'
                        }
                    />
                    <div
                        className={`h-px flex-1 ${
                            currentStep === 3 ? 'bg-emerald-600' : 'bg-border'
                        }`}
                    />
                    <StepIndicator
                        number={3}
                        label="Results"
                        status={currentStep === 3 ? 'active' : 'inactive'}
                    />
                </div>

                {currentStep !== 3 && (
                    <section className="flex flex-col gap-5 rounded-xl border bg-card p-4 shadow-xs sm:p-6">
                        {!selectedFile ? (
                            <div className="flex flex-col gap-3">
                                <UploadArea
                                    isDragOver={isDragOver}
                                    onDragOver={handleDragOver}
                                    onDragLeave={handleDragLeave}
                                    onDrop={handleDrop}
                                    onChange={handleFileChange}
                                />

                                <div className="flex flex-col gap-3 rounded-lg border border-border bg-muted p-4">
                                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                        <div className="flex min-w-0 items-center gap-3">
                                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                                                <Camera className="h-5 w-5" />
                                            </div>
                                            <div className="min-w-0">
                                                <h3 className="text-sm font-bold text-foreground">
                                                    Take a photo
                                                </h3>
                                                <p className="text-xs text-muted-foreground">
                                                    Use the device camera to
                                                    capture the TOR directly.
                                                </p>
                                            </div>
                                        </div>

                                        {cameraStream ? (
                                            <Button
                                                type="button"
                                                variant="outline"
                                                onClick={stopCamera}
                                                className="gap-2"
                                            >
                                                <X className="h-4 w-4" />
                                                Stop camera
                                            </Button>
                                        ) : (
                                            <Button
                                                type="button"
                                                variant="outline"
                                                onClick={handleStartCamera}
                                                className="gap-2"
                                            >
                                                <Camera className="h-4 w-4" />
                                                Enable camera
                                            </Button>
                                        )}
                                    </div>

                                    {cameraStream && (
                                        <div className="flex flex-col gap-3">
                                            <video
                                                ref={videoRef}
                                                autoPlay
                                                muted
                                                playsInline
                                                className="max-h-[28rem] w-full rounded-md border border-input bg-black object-contain"
                                            />
                                            <Button
                                                type="button"
                                                onClick={handleCapturePhoto}
                                                className="gap-2"
                                            >
                                                <Camera className="h-4 w-4" />
                                                Capture photo
                                            </Button>
                                        </div>
                                    )}

                                    {cameraError && (
                                        <p className="text-xs text-accent-foreground">
                                            {cameraError}
                                        </p>
                                    )}

                                    <canvas
                                        ref={canvasRef}
                                        className="hidden"
                                        aria-hidden="true"
                                    />
                                </div>
                            </div>
                        ) : (
                            <div className="rounded-lg border border-input bg-muted p-4">
                                <div className="flex items-center gap-2">
                                    <FileImage className="h-4 w-4 text-muted-foreground" />
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate text-xs font-medium text-foreground">
                                            {selectedFile.name}
                                        </p>
                                        <p className="text-[10px] text-muted-foreground">
                                            {(
                                                selectedFile.size /
                                                1024 /
                                                1024
                                            ).toFixed(2)}{' '}
                                            MB
                                        </p>
                                    </div>
                                </div>
                            </div>
                        )}

                        <SignaturePicker
                            personnel={signaturePersonnel}
                            value={data.expected_signatures}
                            onChange={handleExpectedSignatureChange}
                        />

                        {clientError && (
                            <p className="text-xs text-accent-foreground">
                                {clientError}
                            </p>
                        )}
                        <InputError message={errors.tor_file} />
                        <InputError message={errors.model_key} />
                        <InputError
                            message={
                                errors['expected_signatures.sig1_prepared_by']
                            }
                        />
                        <InputError
                            message={
                                errors['expected_signatures.sig2_checked_by']
                            }
                        />
                        <InputError
                            message={
                                errors['expected_signatures.sig3_certified_by']
                            }
                        />

                        {currentStep === 2 && (
                            <div className="rounded-lg border border-border bg-muted p-4">
                                <div className="mb-3 flex items-center gap-2 text-xs font-medium text-foreground">
                                    <CheckCircle2 className="h-4 w-4 text-[#20966b]" />
                                    <span>
                                        {analysisStages[analysisStageIndex]}
                                    </span>
                                </div>
                                <div className="h-2 overflow-hidden rounded-full bg-secondary">
                                    <div
                                        className="h-full rounded-full bg-[#20966b] transition-all"
                                        style={{
                                            width: `${
                                                ((analysisStageIndex + 1) /
                                                    analysisStages.length) *
                                                100
                                            }%`,
                                        }}
                                    />
                                </div>
                            </div>
                        )}

                        <Button
                            onClick={handleRunAnalysis}
                            disabled={
                                processing ||
                                isSubmittingAnalysis ||
                                !selectedFile
                            }
                            size="lg"
                        >
                            {processing || isSubmittingAnalysis ? (
                                <>
                                    <span className="h-3 w-3 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                                    <span>Analyzing...</span>
                                </>
                            ) : (
                                <>
                                    <Search className="h-4 w-4" />
                                    <span>Run Forgery Analysis</span>
                                </>
                            )}
                        </Button>

                        <div className="rounded-lg border border-l-2 border-l-brand-gold bg-muted p-4">
                            <h3 className="mb-2 text-sm font-bold">
                                For best results
                            </h3>
                            <ul className="list-disc space-y-1 pl-4 text-sm text-muted-foreground">
                                <li>
                                    Ensure all four edges of the TOR are visible
                                </li>
                                <li>Minimize shadows on the document</li>
                                <li>
                                    Upload the original TOR, not a photocopy of
                                    a photocopy
                                </li>
                            </ul>
                        </div>
                    </section>
                )}

                {currentStep === 3 && latestAnalysis && (
                    <>
                        <ResultsPanel result={latestAnalysis} />
                        <SectionBox
                            title="Actions"
                            description="Start a new analysis when another TOR needs review."
                        >
                            <Button
                                type="button"
                                variant="outline"
                                onClick={handleReset}
                                className="gap-2"
                            >
                                <RotateCcw className="h-4 w-4" />
                                Analyze another TOR
                            </Button>
                        </SectionBox>
                    </>
                )}
            </div>
        </>
    );
}

UploadTor.layout = {
    breadcrumbs: [
        {
            title: 'Upload Transcript of Records',
            href: uploadTor(),
        },
    ],
};
