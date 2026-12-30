# Ngeklip --- Technical Specification & Architecture Blueprint

**Product:** Ngeklip\
**Platform:** Android-first\
**Document:** Technical Specification v1.3\
**Status:** Architecture baseline — VOD link clipping extension\
**Product direction:** Balanced clipping studio with AI-assisted
discovery, advanced editing, and community templates

------------------------------------------------------------------------

## 1. Product overview

Ngeklip is an Android video clipping and editing application. Users can
import local videos or provide supported direct MP4 and HLS sources,
identify interesting moments with AI, edit clips in a multi-layer
timeline, and export finished videos to their device.

AI is an accelerator, not a requirement. Manual clipping, editing,
templates, and rendering must remain usable without an AI API key.

### 1.1 Product goals

-   Make it easy to turn long-form video into short-form clips.
-   Support local video, direct MP4, and supported HLS sources.
-   Offer multi-provider AI integration using Bring Your Own Key (BYOK).
-   Provide an advanced, multi-track editor.
-   Render reliably on Android devices.
-   Support a community library of shareable templates.
-   Keep user video processing local wherever practical.

### 1.2 MVP scope

**Included** - Android application. - Local video import. - Direct MP4
source support. - HLS source support for compatible, non-DRM streams. -
Metadata extraction and preview. - Manual clipping. - AI transcription
and moment suggestions through provider adapters. - Advanced multi-layer
timeline editor. - Hybrid Media3 and FFmpeg rendering architecture. -
SQLite local persistence. - Supabase authentication and community
backend. - Template publishing, discovery, download, likes, and
reporting. - Rewarded ads and one-time supporter entitlement
foundations.

**Excluded from initial release** - DRM bypass. - Scraping or bypassing
access controls on closed platforms. - Cloud rendering of user videos. -
Full social network features such as messaging and creator feeds. -
Motion tracking and complex chroma-key workflows. - Arbitrary executable
code inside imported templates.

------------------------------------------------------------------------

## 2. Final architecture decisions

  Area                          Decision
  ----------------------------- --------------------------------------------
  Product name                  Ngeklip
  Platform                      Android-first
  UI framework                  Expo + React Native
  Language                      TypeScript
  Native integration            Kotlin + Expo Modules API
  Video playback                AndroidX Media3 ExoPlayer
  Primary rendering             Media3 Transformer
  Advanced rendering fallback   FFmpeg-based native pipeline
  State management              Zustand
  Runtime validation            Zod
  Local database                SQLite
  Secret storage                Android Keystore-backed secure storage
  Background work               WorkManager where appropriate
  Backend                       Supabase
  Remote database               PostgreSQL
  Authentication                Supabase Auth
  Remote storage                Supabase Storage
  Server-side logic             Supabase Edge Functions
  AI strategy                   Multi-provider BYOK
  Editor                        Advanced multi-track timeline
  Template format               Versioned declarative JSON
  Render scheduling             Serial queue by default
  Monetization                  Rewarded ads + one-time supporter purchase

### 2.1 Architecture principles

1.  UI components must not call native renderers directly.
2.  Rendering must be driven by a versioned editor document.
3.  Media3 is the default engine; FFmpeg is used only when required by
    an operation.
4.  Local editing and rendering must not depend on Supabase
    availability.
5.  API keys must never be stored in SQLite or sent to the Ngeklip
    backend.
6.  Community templates must be declarative data, never executable code.
7.  Every long-running job must have persisted state and recoverable
    failure information.
8.  Source URLs and downloaded media must be validated before
    processing.
9.  No silent full-download fallback when segment-only retrieval is
    unavailable.
10. Remote access must be protected by server-side authorization and
    database RLS.

------------------------------------------------------------------------

## 3. System architecture

``` text
Ngeklip Android Application
|
+-- React Native UI
|   +-- Home
|   +-- Projects
|   +-- Source picker
|   +-- AI clip discovery
|   +-- Advanced editor
|   +-- Templates
|   +-- Community
|   +-- Settings
|
+-- Application Services
|   +-- Project service
|   +-- Source service
|   +-- AI orchestration
|   +-- Editor document service
|   +-- Render job manager
|   +-- Template service
|   +-- Entitlement service
|
+-- Persistence
|   +-- SQLite
|   +-- Secure credential storage
|   +-- App-private media cache
|
+-- Android Native Modules
|   +-- Media3 playback
|   +-- Media3 Transformer
|   +-- FFmpeg adapter
|   +-- Media metadata and extraction
|   +-- WorkManager integration
|
+-- Supabase
    +-- Auth
    +-- PostgreSQL
    +-- Storage
    +-- Edge Functions
```

### 3.1 Local/cloud boundary

**Local** - Source media metadata. - Video and audio processing. -
Transcripts, unless the user explicitly chooses a cloud AI provider. -
Clip candidates. - Editor documents. - Render jobs and outputs. - API
credentials. - Temporary media files.

**Cloud** - User profile. - Public template metadata and versions. -
Template previews and approved assets. - Likes and reports. - Purchase
verification records and entitlements. - Public application
configuration.

Ngeklip must not upload source videos to the community backend by
default.

------------------------------------------------------------------------

## 4. Video source ingestion

### 4.1 Supported source types

``` ts
export type SourceType =
  | "local_file"
  | "direct_mp4"
  | "hls";
```

  ------------------------------------------------------------------------
  Capability              Local file         Direct MP4                HLS
  --------------- ------------------ ------------------ ------------------
  Metadata                       Yes                Yes                Yes

  Preview                        Yes                Yes                Yes

  Audio                          Yes                Yes                Yes
  extraction                                            

  Timestamp                      Yes                Yes                Yes
  selection                                             

  Segment            Local seek/read       If supported  Supported segment
  retrieval                                                      selection

  DRM-protected                   No                 No                 No
  media                                                 
  ------------------------------------------------------------------------

### 4.2 MP4 workflow

``` text
User supplies URL
    |
    v
Validate URL and host
    |
    v
Probe headers and content type
    |
    v
Read container metadata
    |
    v
Check HTTP Range support
    |
    v
Resolve required time range
    |
    v
Fetch required byte ranges when feasible
    |
    v
Validate local media
    |
    v
Ready for preview/render
```

HTTP Range operates on byte offsets, not timestamps. Ngeklip therefore
needs container metadata and keyframe information to map a requested
time range to useful byte ranges. If the source cannot be safely
retrieved by range, the app must explain the limitation and offer a
user-controlled alternative such as importing a local file. It must not
silently download the entire video.

### 4.3 HLS workflow

``` text
Master playlist
    |
    v
Select compatible variant
    |
    v
Read media playlist
    |
    v
Map requested timestamps to segments
    |
    v
Resolve initialization and audio segments
    |
    v
Fetch required segments
    |
    v
Validate and prepare local media
    |
    v
Ready for preview/render
```

The HLS implementation must account for: - Master and media playlists. -
Variant selection. - Segment durations. - Initialization segments. -
Audio renditions. - Relative URLs. - Discontinuities. - Encryption
metadata. - Expired or unavailable segments.

Only supported, non-DRM sources may be processed. Ngeklip must not
bypass DRM or access controls.

### 4.4 Source adapter contract

``` ts
export interface SourceInfo {
  id: string;
  type: SourceType;
  durationMs: number;
  width: number;
  height: number;
  hasAudio: boolean;
  supportsRange: boolean;
  mimeType?: string;
}

export interface SegmentRequest {
  sourceId: string;
  startMs: number;
  endMs: number;
  includeAudio: boolean;
}

export interface LocalMedia {
  uri: string;
  mimeType: string;
  sizeBytes?: number;
}

export interface SourceAdapter {
  supports(input: string): boolean;
  validate(input: string): Promise<SourceInfo>;
  fetchSegment(request: SegmentRequest): Promise<LocalMedia>;
  extractAudio(request: SegmentRequest): Promise<LocalMedia>;
  cancel(operationId: string): Promise<void>;
}
```

### 4.5 URL and network security

-   Allow only supported schemes, normally HTTPS.
-   Reject loopback, link-local, private-network, and other prohibited
    destination ranges.
-   Revalidate redirects and resolved addresses to mitigate SSRF.
-   Apply connection, read, and total operation timeouts.
-   Limit playlist size, redirect count, segment count, and total bytes.
-   Do not log signed URLs or authorization headers.
-   Treat remote playlist and metadata content as untrusted input.

------------------------------------------------------------------------

## 5. Hybrid rendering engine

### 5.1 Engine strategy

Media3 Transformer is the default rendering engine. FFmpeg is a fallback
for operations that are unsupported or materially impractical in the
Media3 pipeline.

The editor document must be independent of the selected renderer.

### 5.2 Renderer contract

``` ts
export type RenderEngineName = "media3" | "ffmpeg";

export interface RenderRequest {
  jobId: string;
  projectId: string;
  documentId: string;
  output: ExportSettings;
}

export interface RenderResult {
  outputUri: string;
  durationMs: number;
  width: number;
  height: number;
  fileSizeBytes: number;
}

export interface EngineCapability {
  supported: boolean;
  unsupportedOperations: string[];
  estimatedCost?: number;
}

export interface RenderEngineAdapter {
  canRender(document: EditorDocument): Promise<EngineCapability>;
  render(request: RenderRequest): Promise<RenderResult>;
  cancel(jobId: string): Promise<void>;
}
```

### 5.3 Routing policy

  Operation                      Preferred engine
  ------------------------------ ------------------
  Trim one video                 Media3
  Crop, scale, rotate            Media3
  Basic video effects            Media3
  Basic audio processing         Media3
  Supported compositions         Media3
  Complex filter graph           FFmpeg
  Unsupported advanced effects   FFmpeg
  Unsupported Media3 operation   FFmpeg fallback

Do not route work to FFmpeg merely because the editor is labelled
advanced. Check actual capabilities first.

### 5.4 Rendering flow

``` text
Editor Document
    |
    v
Document Validation
    |
    v
Capability Resolver
    |
    +---- Supported ----> Media3
    |
    +---- Unsupported --> FFmpeg
    |
    v
Render
    |
    v
Output Validation
    |
    v
Gallery Export
    |
    v
Cleanup
```

### 5.5 Render constraints

-   Use a serial render queue by default.
-   Detect available storage before rendering.
-   Detect unsupported codecs and formats.
-   Prefer H.264 video and AAC audio for broad Android compatibility.
-   Support 9:16 export as a primary preset.
-   Validate output dimensions, duration, audio presence, and file
    readability.
-   Clean temporary files after success or terminal failure.
-   Preserve enough job metadata to recover after process death.
-   Do not promise true mid-encode pause/resume unless the selected
    engine supports it. A safe retry may require restarting a render
    stage.

### 5.6 FFmpeg licensing

Before release: - Record the exact FFmpeg build and enabled libraries. -
Review LGPL/GPL implications of the selected configuration. - Keep
required notices and source-offer obligations where applicable. - Avoid
unverified third-party binaries. - Obtain legal review for the final
distribution configuration.

------------------------------------------------------------------------

## 6. Advanced editor specification

### 6.1 MVP editor capabilities

  Feature                           Scope
  --------------------------------- -------------
  Multi-track timeline              MVP
  Multiple video clips              MVP
  Duplicate video layer             MVP
  Audio tracks                      MVP
  Text and caption layers           MVP
  Image overlays                    MVP
  Split and trim                    MVP
  Crop, position, scale, rotation   MVP
  Layer ordering                    MVP
  Volume control                    MVP
  Basic transitions                 MVP
  Basic keyframe animation          Limited MVP
  Advanced chroma key               Post-MVP
  Motion tracking                   Post-MVP

#### 6.1.1 Duplicate video layer

Users can duplicate a video clip onto a new video track.

-   The duplicate references the same `assetId`; the source file is not
    copied.
-   Position, scale, rotation, crop, and effects are independent per clip.
-   The new track is muted by default to avoid doubled audio.
-   Preview and export must composite both video layers identically.
-   To validate by prototype: simultaneous multi-layer video preview, and
    decoding performance and memory use on low-end devices.

#### 6.1.2 Editor roadmap

Goal: a powerful editor focused on short-form clipping, delivered in stages.

-   **MVP:** multi-track timeline, split and trim, duplicate video layer,
    transform, text and captions, volume, basic transitions, undo/redo.
-   **Stage 2:** speed curves, full keyframes, filters and color correction,
    masking, blend modes, beat sync.
-   **Stage 3:** background removal, chroma key, motion tracking,
    stabilization.

These stages are editor feature stages, separate from the implementation
phases in section 14. Other MVP items in the table above remain in scope.

### 6.2 Editor document model

``` ts
export interface EditorDocument {
  id: string;
  version: number;
  schemaVersion: number;

  canvas: {
    width: number;
    height: number;
    fps: number;
    background: string;
  };

  durationMs: number;
  tracks: EditorTrack[];
  export: ExportSettings;
}

export interface EditorTrack {
  id: string;
  type: "video" | "audio" | "text" | "image";
  order: number;
  muted: boolean;
  locked: boolean;
  clips: EditorClip[];
}

export interface EditorClip {
  id: string;
  assetId?: string;
  timelineStartMs: number;
  timelineEndMs: number;
  sourceStartMs?: number;
  sourceEndMs?: number;

  transform?: {
    x: number;
    y: number;
    scaleX: number;
    scaleY: number;
    rotation: number;
    opacity: number;
  };

  effects: EditorEffect[];
  keyframes?: Keyframe[];
}
```

### 6.3 Preview architecture

-   ExoPlayer handles source playback.
-   Native/React Native overlay layers display text and image elements.
-   Zustand holds transient editor interaction state.
-   SQLite stores durable editor documents.
-   Preview and export must share the same composition semantics.
-   Preview may use simplified effects, but any difference must be
    explicit and visible to the user.

### 6.4 Undo/redo

Use command-based history or immutable document snapshots with bounded
history.

``` ts
export interface EditorCommand {
  id: string;
  type: string;
  apply(document: EditorDocument): EditorDocument;
  revert(document: EditorDocument): EditorDocument;
}
```

Avoid storing every pointer movement as a separate durable database
write. Coalesce drag operations and persist at sensible checkpoints.

------------------------------------------------------------------------

## 7. AI provider architecture

### 7.1 BYOK strategy

Users provide their own API keys for supported AI providers. Credentials
are stored in secure device storage and are never sent to Ngeklip's
Supabase project.

The application must remain useful without credentials.

### 7.2 Provider contracts

``` ts
export interface AIProviderCapabilities {
  transcription: boolean;
  textAnalysis: boolean;
  multimodal: boolean;
}

export interface AIProvider {
  id: string;
  capabilities: AIProviderCapabilities;

  validateCredentials(): Promise<boolean>;

  transcribe?(
    audio: LocalMedia,
    options: TranscriptionOptions
  ): Promise<Transcript>;

  analyzeMoments(
    transcript: Transcript,
    options: AnalysisOptions
  ): Promise<ClipCandidate[]>;
}

export interface AnalysisOptions {
  language?: string;
  targetDurationSec: number;
  candidateLimit: number;
  contentStyle?: string;
}
```

In production, transcription and analysis should be separate capability
interfaces so providers can be combined.

### 7.3 Credential lifecycle

``` text
User enters key
    |
    v
Store in secure device storage
    |
    v
Validate provider credentials
    |
    v
Save non-secret provider preference in SQLite
    |
    v
Use key only for requested provider operation
    |
    v
Handle authentication/rate-limit/timeout errors
```

### 7.4 AI reliability

-   Set request timeouts.
-   Use exponential backoff for retryable errors.
-   Do not retry invalid credentials indefinitely.
-   Chunk long audio and preserve timestamp offsets.
-   Validate AI-generated timestamps against source duration.
-   Keep original transcript and candidate provenance.
-   Show provider/model and estimated usage where available.
-   Do not send credentials to analytics or crash reporting.

------------------------------------------------------------------------

## 8. Local SQLite database

SQLite is the source of truth for local projects and rendering state.

### 8.1 Tables

  Table                    Purpose
  ------------------------ ----------------------------
  `projects`               Local projects
  `source_assets`          Source metadata
  `transcript_segments`    Timestamped transcript
  `clip_candidates`        AI suggestions
  `editor_documents`       Versioned editor document
  `editor_tracks`          Timeline track projection
  `editor_clips`           Timeline clip projection
  `render_jobs`            Render queue and recovery
  `render_outputs`         Export metadata
  `storage_records`        Temporary and cached files
  `provider_preferences`   Non-secret AI settings
  `template_cache`         Downloaded templates

### 8.2 Initial SQLite DDL

``` sql
PRAGMA foreign_keys = ON;

CREATE TABLE projects (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER
);

CREATE TABLE source_assets (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  source_type TEXT NOT NULL,
  source_uri TEXT NOT NULL,
  duration_ms INTEGER,
  width INTEGER,
  height INTEGER,
  mime_type TEXT,
  supports_range INTEGER DEFAULT 0,
  metadata_json TEXT,
  created_at INTEGER NOT NULL,
  FOREIGN KEY(project_id)
    REFERENCES projects(id) ON DELETE CASCADE
);

CREATE TABLE transcript_segments (
  id TEXT PRIMARY KEY,
  source_id TEXT NOT NULL,
  start_ms INTEGER NOT NULL,
  end_ms INTEGER NOT NULL,
  text TEXT NOT NULL,
  speaker TEXT,
  FOREIGN KEY(source_id)
    REFERENCES source_assets(id) ON DELETE CASCADE
);

CREATE INDEX idx_transcript_source_time
ON transcript_segments(source_id, start_ms);

CREATE TABLE clip_candidates (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  start_ms INTEGER NOT NULL,
  end_ms INTEGER NOT NULL,
  hook TEXT,
  reason TEXT,
  score REAL,
  status TEXT DEFAULT 'suggested',
  metadata_json TEXT,
  FOREIGN KEY(project_id)
    REFERENCES projects(id) ON DELETE CASCADE
);

CREATE TABLE editor_documents (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL UNIQUE,
  schema_version INTEGER NOT NULL,
  document_json TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  FOREIGN KEY(project_id)
    REFERENCES projects(id) ON DELETE CASCADE
);

CREATE TABLE editor_tracks (
  id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL,
  type TEXT NOT NULL,
  track_order INTEGER NOT NULL,
  muted INTEGER DEFAULT 0,
  locked INTEGER DEFAULT 0,
  FOREIGN KEY(document_id)
    REFERENCES editor_documents(id) ON DELETE CASCADE
);

CREATE TABLE editor_clips (
  id TEXT PRIMARY KEY,
  track_id TEXT NOT NULL,
  asset_id TEXT,
  timeline_start_ms INTEGER NOT NULL,
  timeline_end_ms INTEGER NOT NULL,
  source_start_ms INTEGER,
  source_end_ms INTEGER,
  clip_json TEXT NOT NULL,
  FOREIGN KEY(track_id)
    REFERENCES editor_tracks(id) ON DELETE CASCADE
);

CREATE INDEX idx_editor_clips_track_time
ON editor_clips(track_id, timeline_start_ms);

CREATE TABLE render_jobs (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  status TEXT NOT NULL,
  engine TEXT,
  progress REAL DEFAULT 0,
  retry_count INTEGER DEFAULT 0,
  error_code TEXT,
  error_message TEXT,
  checkpoint_json TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  FOREIGN KEY(project_id)
    REFERENCES projects(id) ON DELETE CASCADE
);

CREATE INDEX idx_render_jobs_status
ON render_jobs(status, created_at);

CREATE TABLE render_outputs (
  id TEXT PRIMARY KEY,
  job_id TEXT NOT NULL,
  file_uri TEXT NOT NULL,
  width INTEGER,
  height INTEGER,
  duration_ms INTEGER,
  size_bytes INTEGER,
  created_at INTEGER NOT NULL,
  FOREIGN KEY(job_id)
    REFERENCES render_jobs(id) ON DELETE CASCADE
);

CREATE TABLE storage_records (
  id TEXT PRIMARY KEY,
  project_id TEXT,
  file_uri TEXT NOT NULL UNIQUE,
  file_type TEXT NOT NULL,
  size_bytes INTEGER,
  cleanup_status TEXT DEFAULT 'pending',
  expires_at INTEGER,
  created_at INTEGER NOT NULL
);

CREATE TABLE provider_preferences (
  id TEXT PRIMARY KEY,
  provider_id TEXT NOT NULL,
  model_id TEXT,
  enabled INTEGER DEFAULT 1,
  configuration_json TEXT,
  updated_at INTEGER NOT NULL
);

CREATE TABLE template_cache (
  id TEXT PRIMARY KEY,
  remote_template_id TEXT,
  version INTEGER,
  template_json TEXT NOT NULL,
  installed_at INTEGER NOT NULL
);
```

### 8.3 Local data rules

-   API secrets must not be stored in SQLite.
-   Use transactions when updating the editor document and its
    relational projections.
-   Use integer milliseconds for timeline positions.
-   Add migrations for every schema change.
-   Keep temporary files in app-private storage.
-   Do not delete user exports during cache cleanup.
-   Define project deletion and orphan-file cleanup behavior.

For MVP, `editor_documents.document_json` is the canonical editor state.
Track and clip tables are query-friendly projections and must be updated
transactionally.

------------------------------------------------------------------------

## 9. Supabase PostgreSQL schema

### 9.1 Remote tables

  Table                 Purpose
  --------------------- ------------------------------
  `profiles`            Public user profile
  `public_templates`    Community template metadata
  `template_versions`   Versioned template documents
  `template_likes`      Likes
  `template_reports`    Abuse/copyright reports
  `entitlements`        Supporter status
  `purchase_events`     Purchase verification audit

### 9.2 Initial PostgreSQL DDL

``` sql
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id)
    ON DELETE CASCADE,
  username TEXT UNIQUE NOT NULL,
  display_name TEXT,
  avatar_path TEXT,
  bio TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE public.public_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id),
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL,
  visibility TEXT NOT NULL DEFAULT 'public',
  status TEXT NOT NULL DEFAULT 'pending',
  current_version INTEGER NOT NULL DEFAULT 1,
  preview_path TEXT,
  download_count BIGINT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE public.template_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id UUID NOT NULL
    REFERENCES public.public_templates(id)
    ON DELETE CASCADE,
  version INTEGER NOT NULL,
  schema_version INTEGER NOT NULL,
  template_json JSONB NOT NULL,
  changelog TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(template_id, version)
);

CREATE TABLE public.template_likes (
  template_id UUID REFERENCES public.public_templates(id)
    ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id)
    ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY(template_id, user_id)
);

CREATE TABLE public.template_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id UUID NOT NULL
    REFERENCES public.public_templates(id)
    ON DELETE CASCADE,
  reporter_id UUID NOT NULL REFERENCES auth.users(id),
  reason TEXT NOT NULL,
  details TEXT,
  status TEXT DEFAULT 'open',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE public.entitlements (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id),
  supporter_ad_free BOOLEAN DEFAULT FALSE,
  product_id TEXT,
  expires_at TIMESTAMPTZ,
  verified_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE public.purchase_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id),
  store TEXT NOT NULL,
  product_id TEXT NOT NULL,
  purchase_token_hash TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_public_templates_category
ON public.public_templates(category, status);

CREATE INDEX idx_public_templates_owner
ON public.public_templates(owner_id);

CREATE INDEX idx_template_versions_template
ON public.template_versions(template_id, version);
```

### 9.3 RLS policy requirements

  -----------------------------------------------------------------------
  Resource                Read                    Write
  ----------------------- ----------------------- -----------------------
  Profiles                Public profile fields   Owner only

  Public templates        Approved public         Owner through validated
                          templates               workflow

  Template versions       Approved/public parent  Owner through validated
                                                  workflow

  Likes                   Public count/list as    Authenticated user for
                          intended                self

  Reports                 Reporter/admin          Reporter creates

  Entitlements            Owner-limited view      Server verification
                                                  only

  Purchase events         Owner-limited view      Server only
  -----------------------------------------------------------------------

All exposed tables must have RLS enabled. Policies must be tested with
anonymous users, authenticated owners, and authenticated non-owners. Do
not rely on client-side checks.

The service-role key must never be shipped in the Android application.

### 9.4 Storage buckets

  Bucket                  Access                          Contents
  ----------------------- ------------------------------- --------------------------
  `template-previews`     Public read, controlled write   Preview images
  `community-assets`      Controlled                      Approved template assets
  `user-avatars`          Controlled                      User avatars
  `moderation-evidence`   Private                         Report evidence

Template assets require validation, size limits, and licensing rules. Do
not automatically upload source videos.

------------------------------------------------------------------------

## 10. Module contracts

### 10.1 Source module

``` ts
export interface SourceModule {
  validate(input: string): Promise<SourceInfo>;
  getMetadata(sourceId: string): Promise<SourceInfo>;
  fetchSegment(request: SegmentRequest): Promise<LocalMedia>;
  extractAudio(request: SegmentRequest): Promise<LocalMedia>;
  cancel(operationId: string): Promise<void>;
}
```

### 10.2 AI module

``` ts
export interface AIAnalysisService {
  listProviders(): AIProviderDescriptor[];
  validateProvider(providerId: string): Promise<boolean>;
  transcribe(
    sourceId: string,
    options: TranscriptionOptions
  ): Promise<Transcript>;
  analyzeMoments(
    transcript: Transcript,
    options: AnalysisOptions
  ): Promise<ClipCandidate[]>;
}
```

### 10.3 Template module

``` ts
export interface TemplateEngine {
  validate(input: unknown): ValidationResult;
  import(json: string): Promise<TemplateDocument>;
  export(templateId: string): Promise<string>;
  resolve(
    template: TemplateDocument,
    editor: EditorDocument
  ): ResolvedComposition;
}
```

### 10.4 Rendering module

``` ts
export interface RenderingService {
  estimate(document: EditorDocument): Promise<RenderEstimate>;
  resolveEngine(
    document: EditorDocument
  ): Promise<"media3" | "ffmpeg">;
  render(job: RenderJob): Promise<RenderResult>;
  cancel(jobId: string): Promise<void>;
}
```

### 10.5 Job manager

``` ts
export type JobStatus =
  | "queued"
  | "validating"
  | "analyzing"
  | "draft_ready"
  | "waiting_for_reward"
  | "fetching"
  | "rendering"
  | "exporting"
  | "completed"
  | "failed"
  | "paused"
  | "cancelled"
  | "cleanup_pending";

export interface JobManager {
  enqueue(job: RenderJob): Promise<string>;
  get(jobId: string): Promise<RenderJob>;
  retry(jobId: string): Promise<void>;
  cancel(jobId: string): Promise<void>;
  subscribe(listener: (event: JobEvent) => void): () => void;
}
```

### 10.6 Community module

``` ts
export interface CommunityService {
  publishTemplate(
    template: TemplateDocument
  ): Promise<PublishedTemplate>;

  searchTemplates(
    query: TemplateSearchQuery
  ): Promise<TemplatePage>;

  downloadTemplate(
    templateId: string,
    version?: number
  ): Promise<TemplateDocument>;

  likeTemplate(templateId: string): Promise<void>;

  reportTemplate(
    templateId: string,
    reason: string
  ): Promise<void>;
}
```

### 10.7 Entitlement module

``` ts
export interface EntitlementService {
  getStatus(): Promise<EntitlementStatus>;

  verifyPurchase(
    purchaseToken: string
  ): Promise<EntitlementStatus>;

  restorePurchases(): Promise<EntitlementStatus>;

  canRenderWithoutAd(): Promise<boolean>;
}
```

Rewarded-ad grants and supporter purchases are separate entitlements. A
closed ad is not proof that a reward was earned; only a valid reward
callback may grant the reward. Reward grants must be idempotent.

------------------------------------------------------------------------

## 11. Backend API specification

Use Supabase client SDK and RLS for ordinary CRUD. Use Edge Functions
for privileged operations and workflows that require secrets or
server-side validation.

### 11.1 Function groups

``` text
/functions/v1/
  publish-template
  verify-template
  report-template
  verify-purchase
  restore-entitlement
  get-public-config
```

### 11.2 Community publishing flow

``` text
Create template locally
    |
    v
Validate JSON schema locally
    |
    v
Upload template and preview
    |
    v
Server-side validation
    |
    v
Pending moderation
    |
    +---- Approved ----> Public listing
    |
    +---- Rejected ----> Owner receives reason
```

### 11.3 Template security

-   Use a strict versioned JSON schema.
-   Enforce payload and asset size limits.
-   Allowlist track, layer, effect, animation, and export types.
-   Reject executable code, scripts, shell commands, and unknown
    renderer directives.
-   Validate asset ownership/licensing declarations.
-   Rate-limit publishing and reporting.
-   Maintain moderation audit records.
-   Provide a user reporting and appeal workflow.

------------------------------------------------------------------------

## 12. Job orchestration and recovery

### 12.1 Job lifecycle

``` text
queued
  |
  v
validating
  |
  +---- invalid ----> failed
  |
  v
fetching
  |
  v
rendering
  |
  v
exporting
  |
  v
completed
  |
  v
cleanup_pending
```

AI analysis may occur before fetching/rendering and can produce a
draft-ready state.

### 12.2 Error handling

  Error                  Recovery
  ---------------------- ----------------------------------------
  Invalid URL            Return to source selection
  HTTP 401/403           Request valid access or another source
  HTTP 429 AI            Retry with backoff
  Invalid API key        Ask user to update key
  Storage insufficient   Clean cache or reduce export profile
  Unsupported codec      Try compatible fallback
  Out of memory          Lower render profile and retry safely
  Thermal throttling     Defer or pause where supported
  Process killed         Recover persisted job state
  Render failure         Retry from a safe checkpoint

### 12.3 Background execution

Use WorkManager for deferrable and recoverable background tasks. For
user-visible long-running operations, use Android's applicable
foreground execution requirements and notifications.

Do not assume every rendering operation can be resumed mid-encoding.
Persist stage checkpoints and restart from a safe stage when necessary.

------------------------------------------------------------------------

## 13. Security, privacy, and compliance

  Area               Requirement
  ------------------ -----------------------------------------
  Source access      Process only permitted sources
  DRM                Never bypass
  API keys           Secure device storage
  Local video        App-private cache by default
  Community upload   Validation and moderation
  Template import    Strict schema validation
  Database           RLS enabled
  Billing            Server-side verification
  Ads                Validate reward callback
  Privacy            Privacy policy and accurate disclosures
  Cleanup            Automatic temporary-file cleanup
  Network            HTTPS and URL validation

Additional requirements: - Do not log API keys, access tokens, signed
URLs, or sensitive media metadata. - Provide a way to delete user
account/community data. - Document what is sent to third-party AI
providers. - Obtain user consent before sending audio to a cloud AI
provider. - Provide a clear source permission and copyright notice. -
Follow current Google Play user-data, billing, ads, and
foreground-service policies.

------------------------------------------------------------------------

## 14. Implementation plan

The estimated schedule is **10--13 weeks** for a small experienced team.
This is a planning estimate, not a delivery guarantee.

### Phase 0 --- Foundation

**Estimate:** 1 week

Deliverables: - Expo project and TypeScript configuration. - Expo
Router. - Native Android build. - Expo Modules API integration. - SQLite
setup and migration runner. - Supabase project and environment setup. -
CI build pipeline.

Acceptance: - Development build installs on Android. - Native module can
be invoked from TypeScript. - Database migrations run successfully. -
Environment secrets are not committed.

### Phase 1 --- Video source engine

**Estimate:** 2 weeks

Deliverables: - MP4 adapter. - HLS adapter. - Local file adapter. -
Metadata extraction. - Range capability detection. - Audio extraction. -
Segment retrieval. - Source validation. - Cache manager.

Acceptance: - Compatible MP4 preview works. - Supported HLS preview
works. - Segment retrieval follows requested timestamps. - Unsupported
sources fail with useful explanations. - No silent full-download
fallback.

### Phase 2 --- Native rendering

**Estimate:** 2--3 weeks

Deliverables: - Media3 integration. - FFmpeg integration and licensing
inventory. - Capability resolver. - Trim, crop, scale, and overlays. -
H.264/AAC export. - Gallery export. - Progress and failure events. - Job
persistence and recovery.

Acceptance: - 9:16 export works. - Audio/video synchronization is
correct. - Output is playable in Android gallery. - Queue runs serially
by default. - Temporary files are cleaned.

### Phase 3 --- Advanced editor

**Estimate:** 2--3 weeks

Deliverables: - Multi-track timeline. - Video/audio layers. - Caption
and image layers. - Split/trim. - Transform controls. - Undo/redo. -
Preview composition. - Save/reopen. - Document versioning.

Acceptance: - Multiple layers can be edited. - Project survives
application restart. - Preview and export semantics match.

### Phase 4 --- AI engine

**Estimate:** 2 weeks

Deliverables: - Secure API key storage. - Provider adapters. - Provider
connection test. - Transcription. - Chunk manager. - Moment scoring. -
Candidate review. - Manual fallback.

Acceptance: - At least two providers integrate through the adapter
architecture. - Candidate timestamps are valid. - Manual clipping works
without API credentials.

### Phase 5 --- Community backend

**Estimate:** 2 weeks

Deliverables: - Authentication. - Profile. - Template publishing. -
Version management. - Search. - Likes. - Reporting. - Moderation. -
Import/export.

Acceptance: - Users can submit templates. - Other users can download
approved templates. - Users cannot modify other users' templates. -
Invalid or unsafe templates are rejected.

### Phase 6 --- Monetization and release

**Estimate:** 1--2 weeks

Deliverables: - Rewarded ads. - One-time supporter purchase. - Purchase
verification. - Restore purchase. - Entitlement synchronization. - Crash
monitoring. - Privacy policy. - Play Store internal/closed testing. -
Release Android App Bundle.

------------------------------------------------------------------------

## 15. Testing strategy

### 15.1 Device matrix

  Tier        Test profile
  ----------- -------------------
  Low-end     3--4 GB RAM
  Mid-range   6--8 GB RAM
  High-end    12 GB RAM or more

These are testing categories, not final minimum device requirements.

### 15.2 Required test scenarios

-   MP4 with HTTP Range.
-   MP4 without HTTP Range.
-   HLS with multiple resolutions.
-   HLS with separate audio rendition.
-   Local portrait and landscape video.
-   Variable frame rate video.
-   Long-duration video.
-   Low storage.
-   App backgrounded during rendering.
-   App process killed during rendering.
-   Invalid API key.
-   AI rate limiting.
-   Invalid template JSON.
-   Cross-user RLS access attempt.
-   Purchase restoration.
-   Reward callback duplication.
-   Cache cleanup after failed and successful jobs.

### 15.3 Initial quality targets

  KPI                                                          Initial target
  ----------------------------------------------- ---------------------------
  Render success rate on supported test devices                       \>= 95%
  First clip completion                                               \>= 70%
  Draft persistence                                 No known data-loss defect
  API key leakage                                                        Zero
  Unauthorized community write access                                    Zero
  Silent full-download fallback                                          Zero

Targets must be validated with actual device testing and telemetry. Do
not present these as industry benchmarks.

------------------------------------------------------------------------

## 16. Suggested project structure

``` text
ngeklip/
|
+-- app/
|   +-- (tabs)/
|   |   +-- index.tsx
|   |   +-- projects.tsx
|   |   +-- templates.tsx
|   |   +-- community.tsx
|   |   +-- settings.tsx
|   |
|   +-- create/
|   +-- editor/
|   +-- preview/
|
+-- src/
|   +-- components/
|   +-- features/
|   |   +-- clipping/
|   |   +-- projects/
|   |   +-- editor/
|   |   +-- templates/
|   |   +-- ai-providers/
|   |   +-- community/
|   |   +-- billing/
|   |   +-- ads/
|   |
|   +-- core/
|   |   +-- source/
|   |   +-- ai/
|   |   +-- rendering/
|   |   +-- jobs/
|   |   +-- storage/
|   |   +-- device/
|   |
|   +-- database/
|   |   +-- migrations/
|   |   +-- repositories/
|   |
|   +-- schemas/
|   +-- stores/
|   +-- hooks/
|   +-- utils/
|
+-- modules/
|   +-- native-video/
|       +-- android/
|       |   +-- src/main/java/
|       +-- src/
|
+-- supabase/
|   +-- migrations/
|   +-- functions/
|   +-- seed.sql
|
+-- templates/
|   +-- presets/
|
+-- assets/
+-- tests/
+-- docs/
+-- package.json
+-- app.json
+-- tsconfig.json
```

------------------------------------------------------------------------

## 17. Architecture Decision Records

  ID        Decision                           Status
  --------- ---------------------------------- ----------
  ADR-001   Expo + React Native                Accepted
  ADR-002   Kotlin native Android modules      Accepted
  ADR-003   MP4 + HLS + local source           Accepted
  ADR-004   Multi-provider BYOK                Accepted
  ADR-005   Media3 + FFmpeg hybrid             Accepted
  ADR-006   Advanced multi-track editor        Accepted
  ADR-007   SQLite local persistence           Accepted
  ADR-008   Supabase community backend         Accepted
  ADR-009   Versioned JSON templates           Accepted
  ADR-010   Serial render queue                Accepted
  ADR-011   Rewarded ads + supporter           Accepted
  ADR-012   No automatic source-video upload   Accepted

### Decisions requiring prototype validation

1.  Whether FFmpeg is necessary for the first advanced editor effects or
    Media3 covers them.
2.  How reliably timestamp-based partial retrieval works across MP4
    container layouts and HLS variants.
3.  Which codec configurations provide acceptable quality, speed, and
    licensing terms.
4.  Which Android devices can support the chosen editor preview
    complexity.

------------------------------------------------------------------------

## 18. First vertical-slice prototype

Before implementing the full community and monetization systems, build
one end-to-end flow:

1.  User supplies a compatible direct MP4 URL.
2.  Ngeklip probes metadata and plays a preview.
3.  User selects a timestamp range.
4.  Ngeklip retrieves the required media range where supported.
5.  User opens the advanced timeline editor.
6.  User adds a caption and 9:16 layout.
7.  The capability resolver chooses Media3 or FFmpeg.
8.  Ngeklip renders the clip.
9.  The output is saved to the Android gallery.
10. Temporary cache is cleaned.

### Prototype exit criteria

-   Source preview is stable.
-   Timestamp selection is accurate.
-   Rendering produces a playable file.
-   Audio/video synchronization is correct.
-   Project can be reopened after app restart.
-   Failures are reported clearly.
-   Temporary files are cleaned without deleting user exports.

------------------------------------------------------------------------

## 19. Official technical references

Use current official documentation during implementation; library
versions and Android policies may change.

-   [Expo documentation](https://docs.expo.dev/)
-   [Expo Modules API](https://docs.expo.dev/modules/overview/)
-   [Android Media3](https://developer.android.com/media/media3)
-   [Media3
    Transformer](https://developer.android.com/media/media3/transformer)
-   [Media3
    HLS](https://developer.android.com/media/media3/exoplayer/hls)
-   [Android
    WorkManager](https://developer.android.com/topic/libraries/architecture/workmanager)
-   [Supabase documentation](https://supabase.com/docs)
-   [Supabase Row Level
    Security](https://supabase.com/docs/guides/database/postgres/row-level-security)
-   [Supabase Edge
    Functions](https://supabase.com/docs/guides/functions)
-   [FFmpeg legal information](https://ffmpeg.org/legal.html)
-   [Google Play
    Billing](https://developer.android.com/google/play/billing)
-   [Google Play
    policies](https://support.google.com/googleplay/android-developer/)

------------------------------------------------------------------------

## 20. Final engineering priorities

The recommended implementation order is:

1.  Prove source ingestion and native rendering.
2.  Stabilize the editor document model and preview/export parity.
3.  Add local persistence and robust job recovery.
4.  Integrate AI providers without making AI mandatory.
5.  Add community publishing with RLS and moderation.
6.  Add monetization and release compliance.

**Core product principle:** Ngeklip must remain a useful clipping and
editing application even when the user has no AI API key, no network
connection, and no community account.

The most important early engineering milestone is not the AI integration
or marketplace. It is proving that Ngeklip can reliably ingest supported
video sources, edit them, and export a finished clip across a
representative range of Android devices.


------------------------------------------------------------------------

## 21. YouTube VOD link clipping (planned provider integration)

### 21.1 Product requirement

Ngeklip shall provide a YouTube VOD link workflow as a first-class source
option. The intended user experience is:

1. The user pastes a YouTube VOD URL.
2. Ngeklip validates and resolves the video reference and displays permitted
   metadata (for example title, duration, and thumbnail where permitted).
3. The user selects one or more clip ranges using start/end timestamps.
4. Ngeklip requests only the selected media ranges from an approved and
   contractually permitted media-access provider.
5. The selected media is staged as a temporary source asset, opened in the
   editor, and rendered as an MP4 clip.
6. Temporary source segments are deleted according to the retention policy.

The user should not have to import or store the entire VOD when the approved
source provider supports time-range or segment-level retrieval. This is a
product requirement, not an assumption that YouTube's public watch URL is a
media-file URL.

### 21.2 Permission and provider boundary

A YouTube video being Public does not, by itself, grant Ngeklip permission or
technical access to download, import, cache, or create a local audiovisual
copy. The YouTube integration MUST remain behind a provider adapter and a
server-side capability/authorization gate. Before enabling audiovisual
retrieval in production, the product owner must obtain and document all
required platform approvals, rights-holder permissions, and contractual
terms for the exact intended workflow.

The implementation MUST NOT use scraping, undocumented endpoints, cookie
replay, signature deciphering, DRM circumvention, or other access-control
bypass. It MUST NOT silently fall back to an unapproved downloader. If an
approved retrieval capability is unavailable, Ngeklip must show a clear
unsupported/authorization-required state and offer the supported local-file
workflow instead.

OAuth or connecting a YouTube account is not, by itself, treated as approval
to retrieve audiovisual content. Account connection may be used only for
scopes and actions expressly allowed by the relevant platform terms.

### 21.3 Provider adapter contract

Add a provider interface without binding the app to a particular extraction
implementation:

```ts
export type VODProviderId = 'youtube' | 'twitch';

export interface VODReference {
  provider: VODProviderId;
  canonicalUrl: string;
  providerVideoId: string;
}

export interface VODMetadata {
  title?: string;
  durationMs?: number;
  thumbnailUrl?: string;
  channelName?: string;
}

export interface ClipRange {
  startMs: number;
  endMs: number;
}

export interface AuthorizedMediaCapability {
  provider: VODProviderId;
  canRetrieveSelectedRanges: boolean;
  maxRangeDurationMs?: number;
  expiresAt?: string;
  authorizationReference?: string;
}

export interface VODSourceProvider {
  resolve(url: string): Promise<VODReference>;
  getMetadata(ref: VODReference): Promise<VODMetadata>;
  getMediaCapability(ref: VODReference): Promise<AuthorizedMediaCapability>;
  prepareSelectedRange(
    ref: VODReference,
    range: ClipRange,
    jobId: string
  ): Promise<PreparedMediaAsset>;
}
```

`prepareSelectedRange` may only be implemented by a provider whose approved
capability explicitly permits audiovisual retrieval for the requested video
and range. The returned `PreparedMediaAsset` must follow the existing source
asset contract and must expose expiry/cleanup metadata. Do not expose provider
credentials to the Android client.

### 21.4 Selective retrieval and media handling

- The user selects a range before media retrieval begins.
- Request the smallest permitted range, including only necessary keyframe /
  codec preroll and postroll when the provider requires it for accurate
  decoding. Trim the final output to the exact requested timestamps.
- Do not assume byte offsets map directly to timestamps. MP4 range retrieval
  requires container/index metadata and keyframe-aware mapping; HLS retrieval
  requires selecting the relevant media segments and any required init/key
  material from an authorized manifest.
- Enforce provider limits, expiry, concurrency, and maximum clip duration.
- Use short-lived signed URLs or server-issued scoped tokens where supported.
- Encrypt temporary staged media at rest where practical, isolate it by user
  and job, and delete it after export or timeout according to policy.
- Never retain a full VOD as a hidden fallback when selected-range retrieval
  fails. Return a typed error instead.
- Keep the original VOD URL and provider ID as source provenance in the
  editor project; do not treat a temporary media URL as a permanent asset ID.

### 21.5 UX and failure states

The source screen should offer `YouTube VOD link` alongside Local File,
Direct MP4, and HLS. After URL validation, show metadata and a range selector.
Before starting retrieval, validate the provider capability and the requested
range. Provide explicit states for:

- invalid or unsupported URL;
- metadata unavailable;
- audiovisual retrieval not approved or not enabled;
- video unavailable, private, age/region restricted, or otherwise inaccessible;
- requested range exceeds provider limits;
- media expired or provider request failed;
- selected range prepared and ready for editing.

Do not imply that a Public video is necessarily eligible. Explain that the
user may import a separately obtained source file when they have the rights
to use it.

### 21.6 Backend and security requirements

Add backend API groups for VOD reference resolution, metadata, capability
checks, and selected-range preparation. Provider credentials and approval
configuration must be stored server-side. Add audit events for capability
checks and media preparation, recording provider, video reference, requested
range, authorization/capability result, job ID, and cleanup outcome. Avoid
logging access tokens, signed media URLs, or other secrets.

Supabase Edge Functions may coordinate authentication, metadata, job
creation, and provider calls, but MUST NOT be used as the high-bandwidth
media-ingest or media-proxy server. Use a dedicated media service/object
storage path if the approved provider workflow requires staging. Apply
per-user quotas, rate limits, short-lived access, and automatic cleanup.

### 21.7 Release gate

The YouTube VOD media retrieval feature is feature-flagged and disabled by
default in production until the product owner supplies documented approval
and engineering verifies that the selected provider/API workflow conforms to
those terms. The provider adapter, URL parsing, metadata UI, range selector,
capability interface, and mock-provider tests can be developed beforehand.

The same adapter pattern may support Twitch VOD, but Twitch permissions,
API capabilities, and contractual requirements must be evaluated separately;
YouTube approval must not be treated as Twitch approval, or vice versa.

### 21.8 Acceptance criteria

- A user can paste a supported YouTube VOD URL and see permitted metadata.
- A user can select a start/end range before any media retrieval begins.
- With an approved provider capability enabled, only the selected range plus
  required decode dependencies is prepared; output is trimmed to the chosen
  range.
- The prepared range opens in the existing editor and renders through the
  established Media3/FFmpeg renderer pipeline.
- Without approval/capability, media retrieval is blocked with a clear
  explanation; no scraping or unapproved fallback occurs.
- Temporary media expires and is cleaned up, including after failed jobs.
- Provider credentials never ship in the Android app.
