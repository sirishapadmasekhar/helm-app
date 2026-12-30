
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import {
  Plus, Search, Layers3, FolderOpen, Lightbulb, Megaphone,
  Pencil, Trash2, X, ExternalLink, ArrowLeft, RefreshCw,
  LoaderCircle, Link as LinkIcon, Tag, ChevronRight,
} from 'lucide-react'

import { supabase } from '@/services/supabase/client'
import { useAuth } from '@/features/auth/AuthProvider'

type Segment = {
  id: string
  name: string
  description: string | null
  color_hex: string
  sort_order: number
  is_active: boolean
  created_by: string | null
  created_at: string
}

type Subsegment = {
  id: string
  segment_id: string
  name: string
  description: string | null
  created_by: string | null
  created_at: string
}

type Bucket = {
  id: string
  name: string
  segment_id: string
  subsegment_id: string | null
  description: string | null
  created_by: string | null
  created_at: string
}

type BucketIdea = {
  id: string
  bucket_id: string
  idea_text: string
  sample_link: string | null
  created_by: string | null
  created_at: string
}

type Campaign = {
  id: string
  campaign_idea: string
  sample_link: string | null
  description: string | null
  created_by: string | null
  created_at: string
}

type Profile = {
  id: string
  full_name: string | null
}

type Tab = 'buckets' | 'campaigns' | 'segments'
type ModalType = 'bucket' | 'idea' | 'campaign' | 'segment' | 'subsegment' | null

const DEFAULT_COLOR = '#64748B'

const EMPTY_BUCKET = {
  name: '',
  segment_id: '',
  subsegment_id: '',
  description: '',
}

const EMPTY_IDEA = { idea_text: '', sample_link: '' }

const EMPTY_CAMPAIGN = {
  campaign_idea: '',
  sample_link: '',
  description: '',
}

const EMPTY_SEGMENT = {
  name: '',
  description: '',
  color_hex: DEFAULT_COLOR,
}

const EMPTY_SUBSEGMENT = {
  name: '',
  segment_id: '',
  description: '',
}

const inputClass =
  'w-full rounded-lg border border-line bg-white px-3 py-2.5 text-sm text-ink outline-none focus:border-ink'

const primaryButtonClass =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-ink px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50'

const secondaryButtonClass =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-medium text-ink transition hover:bg-paper'

function errorText(error: unknown) {
  if (error && typeof error === 'object' && 'message' in error) {
    return String((error as { message: string }).message)
  }

  return 'Something went wrong.'
}

function validUrl(value: string) {
  if (!value.trim()) return true

  try {
    const url = new URL(value.trim())
    return url.protocol === 'https:' || url.protocol === 'http:'
  } catch {
    return false
  }
}

function Creator({ name }: { name: string }) {
  return (
    <p className="mt-3 text-[11px] text-muted">
      Created by <span className="font-semibold text-ink">{name}</span>
    </p>
  )
}

export default function MarketingContentBucketBoardsPage() {
  const { profile } = useAuth()

  const currentProfile = profile as unknown as Record<string, unknown> | null

  const currentProfileName =
    (typeof currentProfile?.full_name === 'string' && currentProfile.full_name) ||
    (typeof currentProfile?.name === 'string' && currentProfile.name) ||
    (typeof currentProfile?.email === 'string' && currentProfile.email) ||
    'Current user'

  const [activeTab, setActiveTab] = useState<Tab>('buckets')

  const [segments, setSegments] = useState<Segment[]>([])
  const [subsegments, setSubsegments] = useState<Subsegment[]>([])
  const [buckets, setBuckets] = useState<Bucket[]>([])
  const [ideas, setIdeas] = useState<BucketIdea[]>([])
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [profiles, setProfiles] = useState<Profile[]>([])

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [search, setSearch] = useState('')

  const [selectedBucket, setSelectedBucket] = useState<Bucket | null>(null)
  const [modal, setModal] = useState<ModalType>(null)

  const [editingBucket, setEditingBucket] = useState<Bucket | null>(null)
  const [editingIdea, setEditingIdea] = useState<BucketIdea | null>(null)
  const [editingCampaign, setEditingCampaign] = useState<Campaign | null>(null)
  const [editingSegment, setEditingSegment] = useState<Segment | null>(null)
  const [editingSubsegment, setEditingSubsegment] = useState<Subsegment | null>(null)

  const [bucketForm, setBucketForm] = useState(EMPTY_BUCKET)
  const [ideaForm, setIdeaForm] = useState(EMPTY_IDEA)
  const [campaignForm, setCampaignForm] = useState(EMPTY_CAMPAIGN)
  const [segmentForm, setSegmentForm] = useState(EMPTY_SEGMENT)
  const [subsegmentForm, setSubsegmentForm] = useState(EMPTY_SUBSEGMENT)

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const [
        segmentResult,
        subsegmentResult,
        bucketResult,
        campaignResult,
        profileResult,
      ] = await Promise.all([
        supabase
          .from('founder_marketing_segments')
          .select('*')
          .order('sort_order')
          .order('name'),

        supabase
          .from('founder_marketing_subsegments')
          .select('*')
          .order('name'),

        supabase
          .from('founder_marketing_buckets')
          .select('*')
          .order('created_at', { ascending: false }),

        supabase
          .from('founder_marketing_campaigns')
          .select('*')
          .order('created_at', { ascending: false }),

        supabase
          .from('founder_profiles')
          .select('id, full_name'),
      ])

      if (segmentResult.error) throw segmentResult.error
      if (subsegmentResult.error) throw subsegmentResult.error
      if (bucketResult.error) throw bucketResult.error
      if (campaignResult.error) throw campaignResult.error

      const loadedBuckets = (bucketResult.data || []) as Bucket[]

      setSegments((segmentResult.data || []) as Segment[])
      setSubsegments((subsegmentResult.data || []) as Subsegment[])
      setBuckets(loadedBuckets)
      setCampaigns((campaignResult.data || []) as Campaign[])

      setProfiles(
        profileResult.error
          ? []
          : ((profileResult.data || []) as Profile[]),
      )

      if (loadedBuckets.length > 0) {
        const ideaResult = await supabase
          .from('founder_marketing_bucket_ideas')
          .select('*')
          .in('bucket_id', loadedBuckets.map(item => item.id))
          .order('created_at', { ascending: false })

        if (ideaResult.error) throw ideaResult.error

        setIdeas((ideaResult.data || []) as BucketIdea[])
      } else {
        setIdeas([])
      }

      setSelectedBucket(current => {
        if (!current) return null
        return loadedBuckets.find(item => item.id === current.id) || null
      })
    } catch (err) {
      console.error('Marketing board load error:', err)
      setError(errorText(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const segmentById = (id: string) =>
    segments.find(item => item.id === id)

  const subsegmentById = (id: string | null) =>
    id ? subsegments.find(item => item.id === id) : undefined

  const creatorName = (id: string | null | undefined) => {
    if (!id) return 'Not recorded'

    const matchingProfile = profiles.find(item => item.id === id)

    if (matchingProfile?.full_name?.trim()) {
      return matchingProfile.full_name
    }

    if (id === profile?.id) {
      return currentProfileName
    }

    return 'User'
  }

  const bucketCountForSegment = (id: string) =>
    buckets.filter(item => item.segment_id === id).length

  const bucketCountForSubsegment = (id: string) =>
    buckets.filter(item => item.subsegment_id === id).length

  const ideaCountForBucket = (id: string) =>
    ideas.filter(item => item.bucket_id === id).length

  const selectedBucketIdeas = useMemo(
    () =>
      selectedBucket
        ? ideas.filter(item => item.bucket_id === selectedBucket.id)
        : [],
    [ideas, selectedBucket],
  )

  const filteredBuckets = useMemo(() => {
    const query = search.toLowerCase().trim()

    if (!query) return buckets

    return buckets.filter(bucket => {
      const segment = segments.find(item => item.id === bucket.segment_id)?.name || ''
      const subsegment = subsegments.find(item => item.id === bucket.subsegment_id)?.name || ''

      return (
        bucket.name.toLowerCase().includes(query) ||
        segment.toLowerCase().includes(query) ||
        subsegment.toLowerCase().includes(query) ||
        (bucket.description || '').toLowerCase().includes(query)
      )
    })
  }, [buckets, search, segments, subsegments])

  const filteredCampaigns = useMemo(() => {
    const query = search.toLowerCase().trim()

    if (!query) return campaigns

    return campaigns.filter(item =>
      item.campaign_idea.toLowerCase().includes(query) ||
      (item.description || '').toLowerCase().includes(query),
    )
  }, [campaigns, search])

  const filteredSegments = useMemo(() => {
    const query = search.toLowerCase().trim()

    if (!query) return segments

    return segments.filter(item =>
      item.name.toLowerCase().includes(query) ||
      (item.description || '').toLowerCase().includes(query),
    )
  }, [segments, search])

  const closeModal = () => {
    setModal(null)
    setEditingBucket(null)
    setEditingIdea(null)
    setEditingCampaign(null)
    setEditingSegment(null)
    setEditingSubsegment(null)
    setError('')
  }

  // BUCKETS

  const openNewBucket = () => {
    setEditingBucket(null)
    setBucketForm({
      ...EMPTY_BUCKET,
      segment_id: segments[0]?.id || '',
    })
    setError('')
    setModal('bucket')
  }

  const openEditBucket = (bucket: Bucket) => {
    setEditingBucket(bucket)
    setBucketForm({
      name: bucket.name,
      segment_id: bucket.segment_id,
      subsegment_id: bucket.subsegment_id || '',
      description: bucket.description || '',
    })
    setError('')
    setModal('bucket')
  }

  const saveBucket = async () => {
    if (!bucketForm.name.trim()) {
      setError('Please enter a bucket name.')
      return
    }

    if (!bucketForm.segment_id) {
      setError('Please select a segment.')
      return
    }

    if (
      bucketForm.subsegment_id &&
      !subsegments.some(
        item =>
          item.id === bucketForm.subsegment_id &&
          item.segment_id === bucketForm.segment_id,
      )
    ) {
      setError('Please select a sub-segment belonging to the selected segment.')
      return
    }

    setSaving(true)
    setError('')

    try {
      const payload = {
        name: bucketForm.name.trim(),
        segment_id: bucketForm.segment_id,
        subsegment_id: bucketForm.subsegment_id || null,
        description: bucketForm.description.trim() || null,
        created_by: profile?.id || null,
      }

      const result = editingBucket
        ? await supabase
            .from('founder_marketing_buckets')
            .update({
              name: payload.name,
              segment_id: payload.segment_id,
              subsegment_id: payload.subsegment_id,
              description: payload.description,
            })
            .eq('id', editingBucket.id)
        : await supabase
            .from('founder_marketing_buckets')
            .insert(payload)

      if (result.error) throw result.error

      setSuccess(editingBucket ? 'Bucket updated.' : 'New bucket created.')
      closeModal()
      await loadData()
    } catch (err) {
      setError(errorText(err))
    } finally {
      setSaving(false)
    }
  }

  const deleteBucket = async (bucket: Bucket) => {
    if (!window.confirm(`Delete "${bucket.name}" and all its idea cards?`)) return

    const { error: deleteError } = await supabase
      .from('founder_marketing_buckets')
      .delete()
      .eq('id', bucket.id)

    if (deleteError) {
      setError(errorText(deleteError))
      return
    }

    if (selectedBucket?.id === bucket.id) setSelectedBucket(null)

    setSuccess('Bucket and its ideas deleted.')
    await loadData()
  }

  // IDEAS

  const openNewIdea = () => {
    if (!selectedBucket) return
    setEditingIdea(null)
    setIdeaForm(EMPTY_IDEA)
    setError('')
    setModal('idea')
  }

  const openEditIdea = (idea: BucketIdea) => {
    setEditingIdea(idea)
    setIdeaForm({
      idea_text: idea.idea_text,
      sample_link: idea.sample_link || '',
    })
    setError('')
    setModal('idea')
  }

  const saveIdea = async () => {
    // Capture the selected bucket and narrow its type before async work.
    const bucket = selectedBucket
    if (!bucket) return

    if (!ideaForm.idea_text.trim()) {
      setError('Please enter the idea.')
      return
    }

    if (!validUrl(ideaForm.sample_link)) {
      setError('Please enter a valid http or https link.')
      return
    }

    setSaving(true)
    setError('')

    try {
      const payload = {
        bucket_id: bucket.id,
        idea_text: ideaForm.idea_text.trim(),
        sample_link: ideaForm.sample_link.trim() || null,
        created_by: profile?.id || null,
      }

      const result = editingIdea
        ? await supabase
            .from('founder_marketing_bucket_ideas')
            .update({
              idea_text: payload.idea_text,
              sample_link: payload.sample_link,
            })
            .eq('id', editingIdea.id)
        : await supabase
            .from('founder_marketing_bucket_ideas')
            .insert(payload)

      if (result.error) throw result.error

      setSuccess(editingIdea ? 'Idea updated.' : 'Idea added to bucket.')
      closeModal()
      await loadData()
    } catch (err) {
      setError(errorText(err))
    } finally {
      setSaving(false)
    }
  }

  const deleteIdea = async (idea: BucketIdea) => {
    if (!window.confirm('Delete this idea card?')) return

    const { error: deleteError } = await supabase
      .from('founder_marketing_bucket_ideas')
      .delete()
      .eq('id', idea.id)

    if (deleteError) {
      setError(errorText(deleteError))
      return
    }

    setSuccess('Idea deleted.')
    await loadData()
  }

  // CAMPAIGNS

  const openNewCampaign = () => {
    setEditingCampaign(null)
    setCampaignForm(EMPTY_CAMPAIGN)
    setError('')
    setModal('campaign')
  }

  const openEditCampaign = (campaign: Campaign) => {
    setEditingCampaign(campaign)
    setCampaignForm({
      campaign_idea: campaign.campaign_idea,
      sample_link: campaign.sample_link || '',
      description: campaign.description || '',
    })
    setError('')
    setModal('campaign')
  }

  const saveCampaign = async () => {
    if (!campaignForm.campaign_idea.trim()) {
      setError('Please enter a campaign idea.')
      return
    }

    if (!validUrl(campaignForm.sample_link)) {
      setError('Please enter a valid http or https link.')
      return
    }

    setSaving(true)
    setError('')

    try {
      const payload = {
        campaign_idea: campaignForm.campaign_idea.trim(),
        sample_link: campaignForm.sample_link.trim() || null,
        description: campaignForm.description.trim() || null,
        created_by: profile?.id || null,
      }

      const result = editingCampaign
        ? await supabase
            .from('founder_marketing_campaigns')
            .update({
              campaign_idea: payload.campaign_idea,
              sample_link: payload.sample_link,
              description: payload.description,
            })
            .eq('id', editingCampaign.id)
        : await supabase
            .from('founder_marketing_campaigns')
            .insert(payload)

      if (result.error) throw result.error

      setSuccess(editingCampaign ? 'Campaign updated.' : 'Campaign idea added.')
      closeModal()
      await loadData()
    } catch (err) {
      setError(errorText(err))
    } finally {
      setSaving(false)
    }
  }

  const deleteCampaign = async (campaign: Campaign) => {
    if (!window.confirm('Delete this campaign idea?')) return

    const { error: deleteError } = await supabase
      .from('founder_marketing_campaigns')
      .delete()
      .eq('id', campaign.id)

    if (deleteError) {
      setError(errorText(deleteError))
      return
    }

    setSuccess('Campaign idea deleted.')
    await loadData()
  }

  // SEGMENTS

  const openNewSegment = () => {
    setEditingSegment(null)
    setSegmentForm(EMPTY_SEGMENT)
    setError('')
    setModal('segment')
  }

  const openEditSegment = (segment: Segment) => {
    setEditingSegment(segment)
    setSegmentForm({
      name: segment.name,
      description: segment.description || '',
      color_hex: segment.color_hex || DEFAULT_COLOR,
    })
    setError('')
    setModal('segment')
  }

  const saveSegment = async () => {
    if (!segmentForm.name.trim()) {
      setError('Please enter a segment name.')
      return
    }

    setSaving(true)
    setError('')

    try {
      const payload = {
        name: segmentForm.name.trim(),
        description: segmentForm.description.trim() || null,
        color_hex: segmentForm.color_hex,
      }

      const result = editingSegment
        ? await supabase
            .from('founder_marketing_segments')
            .update(payload)
            .eq('id', editingSegment.id)
        : await supabase
            .from('founder_marketing_segments')
            .insert({
              ...payload,
              sort_order: segments.length + 1,
              created_by: profile?.id || null,
            })

      if (result.error) throw result.error

      setSuccess(editingSegment ? 'Segment updated.' : 'Segment created.')
      closeModal()
      await loadData()
    } catch (err) {
      setError(errorText(err))
    } finally {
      setSaving(false)
    }
  }

  const deleteSegment = async (segment: Segment) => {
    const count = bucketCountForSegment(segment.id)

    if (count > 0) {
      setError(
        `This segment has ${count} bucket(s). Move or delete those buckets before deleting it.`,
      )
      return
    }

    if (!window.confirm(`Delete segment "${segment.name}" and its sub-segments?`)) {
      return
    }

    const { error: deleteError } = await supabase
      .from('founder_marketing_segments')
      .delete()
      .eq('id', segment.id)

    if (deleteError) {
      setError(errorText(deleteError))
      return
    }

    setSuccess('Segment deleted.')
    await loadData()
  }

  // SUB-SEGMENTS

  const openNewSubsegment = (segmentId?: string) => {
    setEditingSubsegment(null)
    setSubsegmentForm({
      ...EMPTY_SUBSEGMENT,
      segment_id: segmentId || segments[0]?.id || '',
    })
    setError('')
    setModal('subsegment')
  }

  const openEditSubsegment = (item: Subsegment) => {
    setEditingSubsegment(item)
    setSubsegmentForm({
      name: item.name,
      segment_id: item.segment_id,
      description: item.description || '',
    })
    setError('')
    setModal('subsegment')
  }

  const saveSubsegment = async () => {
    if (!subsegmentForm.name.trim()) {
      setError('Please enter a sub-segment name.')
      return
    }

    if (!subsegmentForm.segment_id) {
      setError('Please select a parent segment.')
      return
    }

    setSaving(true)
    setError('')

    try {
      const payload = {
        name: subsegmentForm.name.trim(),
        segment_id: subsegmentForm.segment_id,
        description: subsegmentForm.description.trim() || null,
      }

      const result = editingSubsegment
        ? await supabase
            .from('founder_marketing_subsegments')
            .update(payload)
            .eq('id', editingSubsegment.id)
        : await supabase
            .from('founder_marketing_subsegments')
            .insert({
              ...payload,
              created_by: profile?.id || null,
            })

      if (result.error) throw result.error

      setSuccess(
        editingSubsegment ? 'Sub-segment updated.' : 'Sub-segment created.',
      )

      closeModal()
      await loadData()
    } catch (err) {
      setError(errorText(err))
    } finally {
      setSaving(false)
    }
  }

  const deleteSubsegment = async (item: Subsegment) => {
    const count = bucketCountForSubsegment(item.id)

    if (count > 0) {
      setError(
        `This sub-segment has ${count} bucket(s). Reassign those buckets before deleting it.`,
      )
      return
    }

    if (!window.confirm(`Delete sub-segment "${item.name}"?`)) return

    const { error: deleteError } = await supabase
      .from('founder_marketing_subsegments')
      .delete()
      .eq('id', item.id)

    if (deleteError) {
      setError(errorText(deleteError))
      return
    }

    setSuccess('Sub-segment deleted.')
    await loadData()
  }

  const tabs: { id: Tab; label: string; icon: typeof Layers3 }[] = [
    { id: 'buckets', label: 'Content Buckets', icon: Layers3 },
    { id: 'campaigns', label: 'Otomatiks Marketing Campaigns', icon: Megaphone },
    { id: 'segments', label: 'Segments & Sub-segments', icon: Tag },
  ]

  const activeBucketSegment = selectedBucket
    ? segmentById(selectedBucket.segment_id)
    : undefined

  const availableSubsegments = subsegments.filter(
    item => item.segment_id === bucketForm.segment_id,
  )

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 pb-12 pt-20 sm:px-6 sm:pt-24 lg:px-8 lg:pt-28">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted">
            HELM by Otomatiks / Marketing
          </p>

          <h1 className="mt-4 font-display text-3xl font-semibold text-ink">
            Marketing Content Bucket &amp; Boards
          </h1>

          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">
            Organise marketing ideas, references, campaigns and content segments.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadData()}
          className={secondaryButtonClass}
        >
          <RefreshCw size={16} /> Refresh
        </button>
      </header>

      {error && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')}>
            <X size={16} />
          </button>
        </div>
      )}

      {success && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-700">
          <span>{success}</span>
          <button type="button" onClick={() => setSuccess('')}>
            <X size={16} />
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <SummaryCard icon={<Layers3 size={19} />} label="Content Buckets" value={buckets.length} />
        <SummaryCard icon={<Lightbulb size={19} />} label="Bucket Ideas" value={ideas.length} />
        <SummaryCard icon={<Megaphone size={19} />} label="Campaign Ideas" value={campaigns.length} />
        <SummaryCard icon={<Tag size={19} />} label="Segments" value={segments.length} />
        <SummaryCard icon={<Layers3 size={19} />} label="Sub-segments" value={subsegments.length} />
      </div>

      <div className="flex gap-1 overflow-x-auto rounded-xl border border-line bg-white p-1">
        {tabs.map(tab => {
          const Icon = tab.icon
          const active = activeTab === tab.id

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id)
                setSearch('')
                setSelectedBucket(null)
                setError('')
              }}
              className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-4 py-3 text-sm font-semibold transition ${
                active
                  ? 'bg-ink text-white'
                  : 'text-muted hover:bg-paper hover:text-ink'
              }`}
            >
              <Icon size={16} /> {tab.label}
            </button>
          )
        })}
      </div>

      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="relative w-full sm:max-w-sm">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"
          />
          <input
            value={search}
            onChange={event => setSearch(event.target.value)}
            placeholder={
              activeTab === 'buckets'
                ? 'Search buckets, segments, sub-segments...'
                : activeTab === 'campaigns'
                  ? 'Search campaign ideas...'
                  : 'Search segments...'
            }
            className={`${inputClass} pl-9`}
          />
        </div>

        {activeTab === 'buckets' && !selectedBucket && (
          <button
            type="button"
            onClick={openNewBucket}
            disabled={!segments.length}
            className={primaryButtonClass}
          >
            <Plus size={17} /> Add Content Bucket
          </button>
        )}

        {activeTab === 'buckets' && selectedBucket && (
          <button
            type="button"
            onClick={openNewIdea}
            className={primaryButtonClass}
          >
            <Plus size={17} /> Add Idea Card
          </button>
        )}

        {activeTab === 'campaigns' && (
          <button
            type="button"
            onClick={openNewCampaign}
            className={primaryButtonClass}
          >
            <Plus size={17} /> Add Campaign Idea
          </button>
        )}

        {activeTab === 'segments' && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={openNewSegment}
              className={primaryButtonClass}
            >
              <Plus size={17} /> Create Segment
            </button>

            <button
              type="button"
              onClick={() => openNewSubsegment()}
              className={secondaryButtonClass}
            >
              <Plus size={17} /> Create Sub-segment
            </button>
          </div>
        )}
      </div>

      {loading ? (
        <div className="flex min-h-64 items-center justify-center gap-3 text-sm text-muted">
          <LoaderCircle size={20} className="animate-spin" />
          Loading marketing boards...
        </div>
      ) : (
        <>
          {/* BUCKETS */}
          {activeTab === 'buckets' && (
            selectedBucket ? (
              <div className="space-y-4">
                <div
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-white p-4"
                  style={{
                    borderColor: activeBucketSegment?.color_hex || DEFAULT_COLOR,
                  }}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setSelectedBucket(null)}
                      className="rounded-lg border border-line p-2 text-ink hover:bg-paper"
                    >
                      <ArrowLeft size={18} />
                    </button>

                    <div className="min-w-0">
                      <p
                        className="text-xs font-semibold"
                        style={{
                          color: activeBucketSegment?.color_hex || DEFAULT_COLOR,
                        }}
                      >
                        {activeBucketSegment?.name}
                        {selectedBucket.subsegment_id &&
                          ` / ${subsegmentById(selectedBucket.subsegment_id)?.name || ''}`}
                      </p>

                      <h2 className="truncate text-xl font-semibold text-ink">
                        {selectedBucket.name}
                      </h2>

                      <p className="text-xs text-muted">
                        {selectedBucketIdeas.length} idea card(s)
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => openEditBucket(selectedBucket)}
                    className={secondaryButtonClass}
                  >
                    <Pencil size={15} /> Edit Bucket
                  </button>
                </div>

                {selectedBucket.description && (
                  <p className="text-sm text-muted">
                    {selectedBucket.description}
                  </p>
                )}

                {selectedBucketIdeas.length === 0 ? (
                  <EmptyState
                    icon={<Lightbulb size={25} />}
                    title="No ideas in this bucket yet"
                    description="Add your first marketing idea and attach a sample or reference link."
                    action={
                      <button
                        type="button"
                        onClick={openNewIdea}
                        className={primaryButtonClass}
                      >
                        <Plus size={15} /> Add first idea
                      </button>
                    }
                  />
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {selectedBucketIdeas.map((idea, index) => (
                      <article
                        key={idea.id}
                        className="flex min-h-[190px] flex-col rounded-2xl border border-line bg-white p-4"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="rounded-lg bg-paper px-2.5 py-1 text-xs font-semibold text-muted">
                            Idea {selectedBucketIdeas.length - index}
                          </span>

                          <div className="flex gap-1">
                            <IconButton
                              label="Edit idea"
                              onClick={() => openEditIdea(idea)}
                            >
                              <Pencil size={15} />
                            </IconButton>

                            <IconButton
                              label="Delete idea"
                              onClick={() => void deleteIdea(idea)}
                              danger
                            >
                              <Trash2 size={15} />
                            </IconButton>
                          </div>
                        </div>

                        <p className="mt-4 flex-1 whitespace-pre-wrap text-sm leading-6 text-ink">
                          {idea.idea_text}
                        </p>

                        {idea.sample_link && (
                          <a
                            href={idea.sample_link}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-4 inline-flex items-center gap-2 break-all text-sm font-medium text-blue-600 hover:underline"
                          >
                            <ExternalLink size={15} /> Open sample / reference
                          </a>
                        )}

                        <Creator name={creatorName(idea.created_by)} />

                        <p className="mt-1 text-[11px] text-muted">
                          Added {new Date(idea.created_at).toLocaleDateString('en-IN')}
                        </p>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            ) : filteredBuckets.length === 0 ? (
              <EmptyState
                icon={<FolderOpen size={25} />}
                title="No content buckets yet"
                description="Create a marketing bucket and assign it to a segment and optional sub-segment."
                action={
                  <button
                    type="button"
                    onClick={openNewBucket}
                    className={primaryButtonClass}
                  >
                    <Plus size={15} /> Create bucket
                  </button>
                }
              />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {filteredBuckets.map(bucket => {
                  const segment = segmentById(bucket.segment_id)
                  const color = segment?.color_hex || DEFAULT_COLOR
                  const subsegment = subsegmentById(bucket.subsegment_id)

                  return (
                    <article
                      key={bucket.id}
                      className="group flex min-h-[230px] flex-col overflow-hidden rounded-2xl border border-line bg-white transition hover:-translate-y-0.5 hover:shadow-md"
                    >
                      <div
                        className="h-1.5"
                        style={{ backgroundColor: color }}
                      />

                      <div className="flex flex-1 flex-col p-4">
                        <div className="flex items-start justify-between gap-2">
                          <div
                            className="flex h-11 w-11 items-center justify-center rounded-xl"
                            style={{
                              backgroundColor: `${color}18`,
                              color,
                            }}
                          >
                            <FolderOpen size={21} />
                          </div>

                          <div className="flex gap-1">
                            <IconButton
                              label="Edit bucket"
                              onClick={() => openEditBucket(bucket)}
                            >
                              <Pencil size={15} />
                            </IconButton>

                            <IconButton
                              label="Delete bucket"
                              onClick={() => void deleteBucket(bucket)}
                              danger
                            >
                              <Trash2 size={15} />
                            </IconButton>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setSelectedBucket(bucket)}
                          className="mt-4 flex-1 text-left"
                        >
                          <p
                            className="text-xs font-semibold"
                            style={{ color }}
                          >
                            {segment?.name || 'Unassigned segment'}
                          </p>

                          {subsegment && (
                            <p className="mt-0.5 text-xs text-muted">
                              {subsegment.name}
                            </p>
                          )}

                          <h3 className="mt-1 text-lg font-semibold text-ink group-hover:underline">
                            {bucket.name}
                          </h3>

                          <p className="mt-2 line-clamp-2 text-sm text-muted">
                            {bucket.description ||
                              'Open this bucket to view and add ideas.'}
                          </p>
                        </button>

                        <div className="mt-4 border-t border-line pt-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-muted">
                              {ideaCountForBucket(bucket.id)} idea(s)
                            </span>

                            <button
                              type="button"
                              onClick={() => setSelectedBucket(bucket)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-ink hover:underline"
                            >
                              Open bucket <ChevronRight size={14} />
                            </button>
                          </div>

                          <Creator name={creatorName(bucket.created_by)} />
                        </div>
                      </div>
                    </article>
                  )
                })}
              </div>
            )
          )}

          {/* CAMPAIGNS */}
          {activeTab === 'campaigns' && (
            filteredCampaigns.length === 0 ? (
              <EmptyState
                icon={<Megaphone size={25} />}
                title="No marketing campaign ideas yet"
                description="Capture a campaign concept and attach a sample or inspiration link."
                action={
                  <button
                    type="button"
                    onClick={openNewCampaign}
                    className={primaryButtonClass}
                  >
                    <Plus size={15} /> Add campaign idea
                  </button>
                }
              />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {filteredCampaigns.map((campaign, index) => (
                  <article
                    key={campaign.id}
                    className="flex min-h-[220px] flex-col rounded-2xl border border-line bg-white p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="rounded-lg bg-paper px-2.5 py-1 text-xs font-semibold text-muted">
                        Campaign {filteredCampaigns.length - index}
                      </span>

                      <div className="flex gap-1">
                        <IconButton
                          label="Edit campaign"
                          onClick={() => openEditCampaign(campaign)}
                        >
                          <Pencil size={15} />
                        </IconButton>

                        <IconButton
                          label="Delete campaign"
                          onClick={() => void deleteCampaign(campaign)}
                          danger
                        >
                          <Trash2 size={15} />
                        </IconButton>
                      </div>
                    </div>

                    <h3 className="mt-4 whitespace-pre-wrap text-base font-semibold leading-6 text-ink">
                      {campaign.campaign_idea}
                    </h3>

                    {campaign.description && (
                      <p className="mt-2 whitespace-pre-wrap text-sm text-muted">
                        {campaign.description}
                      </p>
                    )}

                    <div className="mt-auto pt-4">
                      {campaign.sample_link ? (
                        <a
                          href={campaign.sample_link}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-2 break-all text-sm font-medium text-blue-600 hover:underline"
                        >
                          <ExternalLink size={15} /> Open sample / reference
                        </a>
                      ) : (
                        <span className="text-xs text-muted">
                          No sample link attached
                        </span>
                      )}
                    </div>

                    <Creator name={creatorName(campaign.created_by)} />
                  </article>
                ))}
              </div>
            )
          )}

          {/* SEGMENTS AND SUB-SEGMENTS */}
          {activeTab === 'segments' && (
            filteredSegments.length === 0 ? (
              <EmptyState
                icon={<Tag size={25} />}
                title="No segments found"
                description="Create a segment to classify your marketing content buckets."
                action={
                  <button
                    type="button"
                    onClick={openNewSegment}
                    className={primaryButtonClass}
                  >
                    <Plus size={15} /> Create segment
                  </button>
                }
              />
            ) : (
              <div className="space-y-4">
                {filteredSegments.map(segment => {
                  const children = subsegments.filter(
                    item => item.segment_id === segment.id,
                  )

                  const color = segment.color_hex || DEFAULT_COLOR

                  return (
                    <section
                      key={segment.id}
                      className="overflow-hidden rounded-2xl border border-line bg-white"
                    >
                      <div
                        className="h-1.5"
                        style={{ backgroundColor: color }}
                      />

                      <div className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center sm:p-5">
                        <div className="flex min-w-0 items-start gap-3">
                          <div
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                            style={{
                              backgroundColor: `${color}18`,
                              color,
                            }}
                          >
                            <Tag size={18} />
                          </div>

                          <div className="min-w-0">
                            <h3 className="font-semibold text-ink">
                              {segment.name}
                            </h3>

                            <p className="mt-1 text-sm text-muted">
                              {segment.description || 'No description added.'}
                            </p>

                            <div className="mt-2 flex flex-wrap gap-2 text-xs">
                              <span
                                className="rounded-full px-2.5 py-1 font-semibold"
                                style={{
                                  backgroundColor: `${color}18`,
                                  color,
                                }}
                              >
                                {bucketCountForSegment(segment.id)} bucket(s)
                              </span>

                              <span className="rounded-full bg-paper px-2.5 py-1 font-semibold text-muted">
                                {children.length} sub-segment(s)
                              </span>
                            </div>

                            <Creator name={creatorName(segment.created_by)} />
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-1">
                          <IconButton
                            label="Add sub-segment"
                            onClick={() => openNewSubsegment(segment.id)}
                          >
                            <Plus size={15} />
                          </IconButton>

                          <IconButton
                            label="Edit segment"
                            onClick={() => openEditSegment(segment)}
                          >
                            <Pencil size={15} />
                          </IconButton>

                          <IconButton
                            label="Delete segment"
                            onClick={() => void deleteSegment(segment)}
                            danger
                          >
                            <Trash2 size={15} />
                          </IconButton>
                        </div>
                      </div>

                      {children.length > 0 && (
                        <div className="border-t border-line bg-paper/50 px-4 py-3 sm:px-5">
                          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted">
                            Sub-segments
                          </p>

                          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                            {children.map(child => (
                              <div
                                key={child.id}
                                className="flex items-center justify-between gap-2 rounded-xl border border-line bg-white p-3"
                              >
                                <div className="min-w-0">
                                  <p className="truncate text-sm font-semibold text-ink">
                                    {child.name}
                                  </p>

                                  <p className="mt-0.5 text-xs text-muted">
                                    {bucketCountForSubsegment(child.id)} bucket(s)
                                  </p>

                                  <p className="mt-1 text-[10px] text-muted">
                                    Created by {creatorName(child.created_by)}
                                  </p>
                                </div>

                                <div className="flex shrink-0 gap-1">
                                  <IconButton
                                    label="Edit sub-segment"
                                    onClick={() => openEditSubsegment(child)}
                                  >
                                    <Pencil size={14} />
                                  </IconButton>

                                  <IconButton
                                    label="Delete sub-segment"
                                    onClick={() => void deleteSubsegment(child)}
                                    danger
                                  >
                                    <Trash2 size={14} />
                                  </IconButton>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </section>
                  )
                })}
              </div>
            )
          )}
        </>
      )}

      {/* MODALS */}
      {modal && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-3 sm:items-center sm:p-5"
          onClick={closeModal}
        >
          <div
            className="my-4 w-full max-w-lg rounded-2xl bg-white shadow-2xl"
            onClick={event => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <div>
                <h2 className="text-lg font-semibold text-ink">
                  {modal === 'bucket' &&
                    (editingBucket ? 'Edit Content Bucket' : 'Create Content Bucket')}

                  {modal === 'idea' &&
                    (editingIdea ? 'Edit Idea Card' : 'Add Idea Card')}

                  {modal === 'campaign' &&
                    (editingCampaign ? 'Edit Campaign Idea' : 'Add Campaign Idea')}

                  {modal === 'segment' &&
                    (editingSegment ? 'Edit Segment' : 'Create Segment')}

                  {modal === 'subsegment' &&
                    (editingSubsegment ? 'Edit Sub-segment' : 'Create Sub-segment')}
                </h2>

                <p className="mt-0.5 text-xs text-muted">
                  {modal === 'bucket' &&
                    'Choose a segment and optionally a sub-segment.'}

                  {modal === 'idea' &&
                    'Capture the idea and add a reference link.'}

                  {modal === 'campaign' &&
                    'Save a campaign concept and its sample link.'}

                  {modal === 'segment' &&
                    'Create a category and choose its colour.'}

                  {modal === 'subsegment' &&
                    'Add a sub-category under a parent segment.'}
                </p>
              </div>

              <button
                type="button"
                onClick={closeModal}
                className="rounded-lg p-2 text-muted hover:bg-paper"
              >
                <X size={19} />
              </button>
            </div>

            <div className="space-y-4 p-5">
              {modal === 'bucket' && (
                <>
                  <FormField label="Bucket name *">
                    <input
                      autoFocus
                      value={bucketForm.name}
                      onChange={event =>
                        setBucketForm({
                          ...bucketForm,
                          name: event.target.value,
                        })
                      }
                      placeholder="Example: Instagram Content Ideas"
                      className={inputClass}
                    />
                  </FormField>

                  <FormField label="Select segment / bucket type *">
                    <select
                      value={bucketForm.segment_id}
                      onChange={event =>
                        setBucketForm({
                          ...bucketForm,
                          segment_id: event.target.value,
                          subsegment_id: '',
                        })
                      }
                      className={inputClass}
                    >
                      <option value="">Choose a segment</option>

                      {segments.map(item => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </FormField>

                  <FormField label="Select sub-segment type">
                    <select
                      value={bucketForm.subsegment_id}
                      onChange={event =>
                        setBucketForm({
                          ...bucketForm,
                          subsegment_id: event.target.value,
                        })
                      }
                      disabled={
                        !bucketForm.segment_id ||
                        availableSubsegments.length === 0
                      }
                      className={inputClass}
                    >
                      <option value="">No sub-segment / General</option>

                      {availableSubsegments.map(item => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>

                    {bucketForm.segment_id &&
                      availableSubsegments.length === 0 && (
                        <p className="mt-1 text-xs text-muted">
                          No sub-segments created under this segment yet.
                        </p>
                      )}
                  </FormField>

                  <FormField label="Description">
                    <textarea
                      rows={3}
                      value={bucketForm.description}
                      onChange={event =>
                        setBucketForm({
                          ...bucketForm,
                          description: event.target.value,
                        })
                      }
                      placeholder="What kind of ideas will be collected here?"
                      className={inputClass}
                    />
                  </FormField>
                </>
              )}

              {modal === 'idea' && (
                <>
                  <FormField label="Idea *">
                    <textarea
                      autoFocus
                      rows={6}
                      value={ideaForm.idea_text}
                      onChange={event =>
                        setIdeaForm({
                          ...ideaForm,
                          idea_text: event.target.value,
                        })
                      }
                      placeholder="Write your marketing idea here..."
                      className={inputClass}
                    />
                  </FormField>

                  <FormField label="Sample / Reference link">
                    <div className="relative">
                      <LinkIcon
                        size={16}
                        className="absolute left-3 top-3 text-muted"
                      />

                      <input
                        type="url"
                        value={ideaForm.sample_link}
                        onChange={event =>
                          setIdeaForm({
                            ...ideaForm,
                            sample_link: event.target.value,
                          })
                        }
                        placeholder="https://example.com"
                        className={`${inputClass} pl-9`}
                      />
                    </div>
                  </FormField>
                </>
              )}

              {modal === 'campaign' && (
                <>
                  <FormField label="Campaign idea *">
                    <textarea
                      autoFocus
                      rows={5}
                      value={campaignForm.campaign_idea}
                      onChange={event =>
                        setCampaignForm({
                          ...campaignForm,
                          campaign_idea: event.target.value,
                        })
                      }
                      placeholder="Describe the campaign idea..."
                      className={inputClass}
                    />
                  </FormField>

                  <FormField label="Sample / Reference link">
                    <div className="relative">
                      <LinkIcon
                        size={16}
                        className="absolute left-3 top-3 text-muted"
                      />

                      <input
                        type="url"
                        value={campaignForm.sample_link}
                        onChange={event =>
                          setCampaignForm({
                            ...campaignForm,
                            sample_link: event.target.value,
                          })
                        }
                        placeholder="https://example.com"
                        className={`${inputClass} pl-9`}
                      />
                    </div>
                  </FormField>

                  <FormField label="Additional notes">
                    <textarea
                      rows={3}
                      value={campaignForm.description}
                      onChange={event =>
                        setCampaignForm({
                          ...campaignForm,
                          description: event.target.value,
                        })
                      }
                      placeholder="Optional campaign notes..."
                      className={inputClass}
                    />
                  </FormField>
                </>
              )}

              {modal === 'segment' && (
                <>
                  <FormField label="Segment name *">
                    <input
                      autoFocus
                      value={segmentForm.name}
                      onChange={event =>
                        setSegmentForm({
                          ...segmentForm,
                          name: event.target.value,
                        })
                      }
                      placeholder="Example: Otomatiks Schools"
                      className={inputClass}
                    />
                  </FormField>

                  <FormField label="Segment colour">
                    <div className="flex items-center gap-3 rounded-lg border border-line p-3">
                      <input
                        type="color"
                        value={segmentForm.color_hex}
                        onChange={event =>
                          setSegmentForm({
                            ...segmentForm,
                            color_hex: event.target.value,
                          })
                        }
                        className="h-10 w-14 cursor-pointer rounded border-0 bg-transparent"
                      />

                      <div>
                        <p className="text-sm font-semibold text-ink">
                          {segmentForm.color_hex.toUpperCase()}
                        </p>

                        <p className="text-xs text-muted">
                          This colour will be used for its buckets and sub-segments.
                        </p>
                      </div>
                    </div>
                  </FormField>

                  <FormField label="Description">
                    <textarea
                      rows={3}
                      value={segmentForm.description}
                      onChange={event =>
                        setSegmentForm({
                          ...segmentForm,
                          description: event.target.value,
                        })
                      }
                      placeholder="What type of content belongs in this segment?"
                      className={inputClass}
                    />
                  </FormField>
                </>
              )}

              {modal === 'subsegment' && (
                <>
                  <FormField label="Parent segment *">
                    <select
                      value={subsegmentForm.segment_id}
                      onChange={event =>
                        setSubsegmentForm({
                          ...subsegmentForm,
                          segment_id: event.target.value,
                        })
                      }
                      className={inputClass}
                    >
                      <option value="">Choose parent segment</option>

                      {segments.map(item => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </FormField>

                  <FormField label="Sub-segment name *">
                    <input
                      autoFocus
                      value={subsegmentForm.name}
                      onChange={event =>
                        setSubsegmentForm({
                          ...subsegmentForm,
                          name: event.target.value,
                        })
                      }
                      placeholder="Example: Instagram, YouTube, Events..."
                      className={inputClass}
                    />
                  </FormField>

                  <FormField label="Description">
                    <textarea
                      rows={3}
                      value={subsegmentForm.description}
                      onChange={event =>
                        setSubsegmentForm({
                          ...subsegmentForm,
                          description: event.target.value,
                        })
                      }
                      placeholder="Describe this sub-segment..."
                      className={inputClass}
                    />
                  </FormField>
                </>
              )}

              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  {error}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 border-t border-line px-5 py-4">
              <button
                type="button"
                onClick={closeModal}
                className="rounded-lg border border-line px-4 py-2.5 text-sm font-medium text-ink hover:bg-paper"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  if (modal === 'bucket') void saveBucket()
                  if (modal === 'idea') void saveIdea()
                  if (modal === 'campaign') void saveCampaign()
                  if (modal === 'segment') void saveSegment()
                  if (modal === 'subsegment') void saveSubsegment()
                }}
                className="inline-flex items-center gap-2 rounded-lg bg-ink px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
              >
                {saving && (
                  <LoaderCircle size={16} className="animate-spin" />
                )}

                {modal === 'bucket'
                  ? editingBucket
                    ? 'Save changes'
                    : 'Create bucket'
                  : modal === 'idea'
                    ? editingIdea
                      ? 'Save changes'
                      : 'Add idea'
                    : modal === 'campaign'
                      ? editingCampaign
                        ? 'Save changes'
                        : 'Add campaign'
                      : modal === 'segment'
                        ? editingSegment
                          ? 'Save changes'
                          : 'Create segment'
                        : editingSubsegment
                          ? 'Save changes'
                          : 'Create sub-segment'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function FormField({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-medium text-ink">
        {label}
      </label>
      {children}
    </div>
  )
}

function SummaryCard({
  icon,
  label,
  value,
}: {
  icon: ReactNode
  label: string
  value: number
}) {
  return (
    <div className="rounded-2xl border border-line bg-white p-4">
      <div className="flex items-center gap-2 text-muted">
        {icon}
        <span className="text-xs font-medium">{label}</span>
      </div>

      <p className="mt-3 text-2xl font-semibold tabular-nums text-ink">
        {value}
      </p>
    </div>
  )
}

function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="flex min-h-[280px] flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-white px-5 py-10 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-paper text-muted">
        {icon}
      </div>

      <h3 className="mt-4 text-base font-semibold text-ink">
        {title}
      </h3>

      <p className="mt-1 max-w-md text-sm text-muted">
        {description}
      </p>

      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

function IconButton({
  children,
  label,
  onClick,
  danger = false,
}: {
  children: ReactNode
  label: string
  onClick: () => void
  danger?: boolean
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      className={`rounded-lg p-2 transition ${
        danger
          ? 'text-muted hover:bg-red-50 hover:text-red-600'
          : 'text-muted hover:bg-paper hover:text-ink'
      }`}
    >
      {children}
    </button>
  )
}
