/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useMemo } from "react";
import { 
  ArrowLeft, 
  RotateCcw, 
  AlertTriangle, 
  AlertCircle, 
  ShieldAlert,
  Edit3, 
  ExternalLink, 
  Activity,
  ThumbsUp, 
  ThumbsDown, 
  MessageSquare, 
  Info,
  ChevronRight,
  ChevronLeft,
  CheckCircle2,
  XCircle,
  X,
  HelpCircle,
  Clock,
  FileText,
  BookOpen,
  Tag,
  Maximize2,
  Minimize2,
  ArrowRight,
  ChevronDown,
  Plus,
  Brain,
  History,
  Database,
  RefreshCcw,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Dot } from 'recharts';

// UI Components
import { 
  Button, 
  Badge, 
  Card, 
  Typography, 
  Input, 
  Modal,
  Toast,
  DataPoint,
  CollapsibleSection
} from "@ui/index";
import { SysBadge } from "@shared/SysBadge";
import { StatusBadge } from "@shared/StatusBadge";
import { ConfidenceBadge, mapScoreToConfidence } from "@shared/ConfidenceBadge";
import { ImpactBadge, mapScoreToImpact } from "@shared/ImpactBadge";
import { RelevanceBadge, mapScoreToRelevance } from "@shared/RelevanceBadge";
import { WorkspaceContainer } from "@components/layout/WorkspaceContainer";
import { WorkspaceLayout } from "@components/layout/WorkspaceLayout";
import { cn } from "@lib/utils";
import { ProgressBanner } from "../components/ProgressBanner";

// Context & Domain
import { useFeatureFlags } from "@/contexts/FeatureToggleContext";
import { useWorkspaceAlerts } from "@/contexts/WorkspaceAlertsContext";
import { MOCK_EVIDENCE_ITEMS, MOCK_CLIENT_DATA, MOCK_ASSESSMENTS, MOCK_DOCUMENTS } from "../mockData";
import { useGroupedEvidence } from "../hooks/useGroupedEvidence";

// Sub-components
import { AssessmentGate } from "../components/AssessmentGate";
import { ReviewItem } from "../components/ReviewItem";
import { ModifyModal, SkipNextStepModal, AddEvidenceTypeModal, CreateClinicalEvidenceModal } from "../modals";
import { ConflictResolutionModal } from "../modals/ConflictResolutionModal";
import { CreateSessionModal } from "../modals/CreateSessionModal";
import { StartAssessmentModal } from "../modals/StartAssessmentModal";
import { UploadDocumentModal } from "../modals/UploadDocumentModal";
import { EntityCard } from "../components";
import { EvidenceWorkspaceCTAs } from "../components/EvidenceWorkspaceCTAs";

// --- EvidenceInsightsCard Helper Components ---

function InsightSectionHeader({ icon: Icon, label }: { icon: any, label: string }) {
  return (
    <div className="flex items-center gap-2 text-slate-800">
      <Icon size={14} />
      <Typography variant="label-micro" className="font-bold uppercase tracking-wider">{label}</Typography>
    </div>
  );
}

function InsightTrendChart({ data }: { data: any[] }) {
  if (!data?.length) return null;
  return (
    <div className="h-32 w-full pt-2">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
          <XAxis 
            dataKey="label" 
            fontSize={10} 
            axisLine={false} 
            tickLine={false}
            tick={{ fill: '#94a3b8' }}
          />
          <YAxis hide domain={[0, 'auto']} />
          <Tooltip 
            contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', fontSize: '12px' }}
          />
          <Line 
            type="monotone" 
            dataKey="value" 
            stroke="#0ea5e9" 
            strokeWidth={3} 
            dot={{ r: 4, fill: '#0ea5e9', strokeWidth: 2, stroke: '#fff' }}
            activeDot={{ r: 6, stroke: '#0ea5e9', strokeWidth: 0 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

function CorrelatedExtractsList({ extractions, onNavigate }: { extractions: any[], onNavigate?: (id: string) => void }) {
  return (
    <div className="space-y-4 pt-2">
      <Typography variant="label-micro" className="text-text-disabled uppercase font-bold tracking-wider flex items-center gap-2">
        Correlated Extracts
      </Typography>
      <div className="space-y-3">
        {extractions.length > 0 ? extractions.map((se, idx) => (
          <div 
            key={se.id || idx} 
            className="group p-3 bg-white border border-divider rounded-lg hover:border-primary/20 transition-all cursor-pointer flex gap-3"
            onClick={() => onNavigate?.(se.sessionId)}
          >
            <div className="mt-1.5 w-1.5 h-1.5 rounded-full bg-slate-400 shrink-0 group-hover:bg-primary transition-colors" />
            <div className="space-y-1">
              <Typography variant="body-sm" className="text-slate-800 line-clamp-2 leading-relaxed">
                {se.text}
              </Typography>
              <div className="flex items-center gap-2 text-[10px] text-slate-400 font-bold uppercase tracking-tight">
                <span className="hover:underline">{se.sourceSession || "External"}</span>
                <span>•</span>
                <span>{se.timestamp || "No time"}</span>
              </div>
            </div>
          </div>
        )) : (
          <div className="p-4 text-center border border-dashed border-divider rounded-xl">
            <Typography variant="body-sm" className="text-slate-400 italic">No secondary correlations detected in current pool</Typography>
          </div>
        )}
      </div>
    </div>
  );
}

function EvidenceInsightsCard({ item, allSnippets, sessions, type, assessments = [], onNavigateToSource }: { item: any, allSnippets: any[], sessions: any[], type: string, assessments?: any[], onNavigateToSource?: (srcId: string) => void }) {
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  
  const isAssessment = type === 'assessment';
  
  // Memoized logic for checking types
  const isObservationType = useMemo(() => {
    return item.type?.toString().toUpperCase() === 'OBSERVATION' || 
           item.subtype?.toString().toUpperCase() === 'OBSERVATION' || 
           item.subtypes?.toString().toUpperCase() === 'OBSERVATION';
  }, [item.type, item.subtype, item.subtypes]);

  const isAssessmentType = useMemo(() => {
    return isAssessment || 
           item.type?.toString().toUpperCase() === 'ASSESSMENT' || 
           item.subtype?.toString().toUpperCase() === 'ASSESSMENT' || 
           item.subtypes?.toString().toUpperCase() === 'ASSESSMENT';
  }, [isAssessment, item.type, item.subtype, item.subtypes]);

  const showAssessmentEvidence = isObservationType || isAssessmentType;

  const isExtractType = useMemo(() => {
    return item.type?.toString().toUpperCase() === 'EXTRACT' || 
           item.subtype?.toString().toUpperCase() === 'EXTRACT' || 
           item.subtypes?.toString().toUpperCase() === 'EXTRACT';
  }, [item.type, item.subtype, item.subtypes]);

  const isDocumentType = useMemo(() => {
    return type === 'document' || 
           item.type?.toString().toUpperCase() === 'DOCUMENT' || 
           item.subtype?.toString().toUpperCase() === 'DOCUMENT' || 
           item.subtypes?.toString().toUpperCase() === 'DOCUMENT';
  }, [type, item.type, item.subtype, item.subtypes]);

  const showDocumentInsights = isExtractType || isDocumentType;

  // 1. Tag Highlights
  const tags = useMemo(() => 
    Array.isArray(item.tags) ? item.tags : (item.tag || item.tagGroups || '').split(',').map((t: string) => t.trim()).filter(Boolean)
  , [item.tags, item.tag, item.tagGroups]);
  
  const tagCounts = useMemo(() => tags.map(tag => {
    const count = allSnippets.filter(s => {
      const sTags = Array.isArray(s.tags) ? s.tags : (s.tag || '').split(',').map((t: string) => t.trim()).filter(Boolean);
      return sTags.some(st => st.toLowerCase() === tag.toLowerCase());
    }).length;
    return { tag, count };
  }), [tags, allSnippets]);

  // 2. Trend Data calculation
  const trendData = useMemo(() => sessions.map(s => {
    const count = allSnippets.filter(sn => {
      const snTags = Array.isArray(sn.tags) ? sn.tags : (sn.tag || '').split(',').map((t: string) => t.trim()).filter(Boolean);
      const matchesTag = snTags.some(st => tags.map(t => t.toLowerCase()).includes(st.toLowerCase()));
      const snSession = sn.sessionId || "";
      return matchesTag && snSession === s.id;
    }).length;
    return { label: new Date(s.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }), value: count };
  }).filter(d => d.value > 0 || sessions.length <= 5), [sessions, allSnippets, tags]);

  // 3. Supporting Evidence
  const supportingEvidence = useMemo(() => allSnippets.filter(s => {
    if (s.id === item.id) return false;
    const sTags = Array.isArray(s.tags) ? s.tags : (s.tag || '').split(',').map((t: string) => t.trim()).filter(Boolean);
    return sTags.some(st => tags.map(t => t.toLowerCase()).includes(st.toLowerCase()));
  }).slice(0, 3), [allSnippets, item.id, tags]);

  // 4. Assessment specific trend
  const relatedAssessmentsTrend = useMemo(() => isAssessment ? assessments
    .filter(a => a.title.toLowerCase().includes(item.label?.split(' ')[0].toLowerCase() || ''))
    .map(a => ({
      label: a.date || (a.subtitle ? a.subtitle.split(' • ')[0] : 'Plan'),
      value: parseInt(a.score) || 0
    }))
    .filter(a => a.value > 0)
    .sort((a, b) => new Date(a.label).getTime() - new Date(b.label).getTime())
    : [], [isAssessment, assessments, item.label]);

  const chartData = useMemo(() => isAssessment && relatedAssessmentsTrend.length > 0 ? relatedAssessmentsTrend : trendData, [isAssessment, relatedAssessmentsTrend, trendData]);

  const sameTestHistorical = useMemo(() => {
    console.log("DEBUG: sameTestHistorical for item", item, "assessments[0]:", assessments[0]);
    const historical = assessments
    .filter(a => {
      const itemTitle = (item.label || item.title || '').trim().toLowerCase();
      const assessmentTitle = (a.title || '').trim().toLowerCase();
      const match = assessmentTitle.includes(itemTitle) || itemTitle.includes(assessmentTitle);
      console.log("DEBUG: filter", assessmentTitle, "vs", itemTitle, "match:", match);
      return match;
    })
    .map(a => ({
      label: a.date || (a.subtitle ? a.subtitle.split(' • ')[0] : 'N/A'),
      value: parseInt(a.score) || 0
    }))
    .filter(a => a.value > 0)
    .sort((a, b) => new Date(a.label).getTime() - new Date(b.label).getTime());

    console.log("DEBUG: sameTestHistorical result count:", historical.length, "historical:", historical);
    return historical;
  }, [assessments, item.label, item.title]);

  const relatedTests = useMemo(() => assessments
    .filter(a => (a.title || '').toLowerCase() !== (item.label || item.title || '').toLowerCase())
    .filter(a => {
        const itemWords = (item.label || item.title || '').toLowerCase().split(' ');
        const testWords = (a.title || a.label || '').toLowerCase().split(' ');
        return itemWords.some(w => w.length > 3 && testWords.includes(w));
    })
    .slice(0, 3), [assessments, item.label, item.title]);

  return (
    <>
    <Card className="p-0 bg-white border border-divider shadow-none rounded-xl overflow-hidden relative">
       <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full -mr-16 -mt-16 blur-3xl" />
       
       <div className="p-6 space-y-6">
         <div className="flex items-center justify-between relative z-10">
         <div className="flex items-center gap-2">
            <div className="p-2 bg-slate-100 rounded-lg text-slate-800">
              <Brain size={18} />
            </div>
            <div>
              <Typography variant="h4" className="font-semibold text-slate-800 tracking-tight">Intelligence Insights</Typography>
              <Typography variant="body-xs" className="text-slate-400">Contextual analysis for this identifier</Typography>
            </div>
         </div>
         <SysBadge>AI Augmented</SysBadge>
       </div>

       <div className="relative z-10">
         {showAssessmentEvidence ? (
         <div className="space-y-6 relative z-10">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Historical Longitudinal Data */}
                <div className="space-y-3 p-4 bg-slate-50/50 rounded-xl border border-slate-100 shadow-none">
                  <div className="flex items-center gap-2 text-slate-800">
                    <History size={14} />
                    <Typography variant="label-micro" className="font-bold uppercase">Historical Trend: {item.label || item.title || 'Same Test'} ({sameTestHistorical.length} pts)</Typography>
                  </div>
                  <div className="h-32 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={sameTestHistorical.length > 0 ? sameTestHistorical : chartData}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                        <XAxis 
                          dataKey="label" 
                          fontSize={10} 
                          axisLine={false} 
                          tickLine={false}
                          tick={{ fill: '#94a3b8' }}
                        />
                        <YAxis hide domain={[0, 'auto']} />
                        <Tooltip 
                          contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', fontSize: '12px' }}
                        />
                        <Line 
                          type="monotone" 
                          dataKey="value" 
                          stroke="#0ea5e9" 
                          strokeWidth={3} 
                          dot={{ r: 4, fill: '#0ea5e9', strokeWidth: 2, stroke: '#fff' }}
                          activeDot={{ r: 6, stroke: '#0ea5e9', strokeWidth: 0 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                   <div className="space-y-3 p-4 bg-slate-50/50 rounded-xl border border-slate-100 shadow-none">
                     <InsightSectionHeader icon={Database} label="Related Test Context" />
                     <div className="space-y-3 pt-1">
                       {relatedTests.length > 0 ? relatedTests.map((rt, idx) => (
                         <div key={idx} className="flex items-center justify-between border-b border-white/40 last:border-0 pb-2 last:pb-0">
                           <div className="space-y-0.5">
                             <Typography variant="body-xs" className="font-bold text-slate-700">{rt.title}</Typography>
                             <Typography variant="body-xs" className="text-slate-400">{rt.date || rt.subtitle || 'Recent'}</Typography>
                           </div>
                           <div className="px-2 py-1 bg-indigo-50 rounded text-[10px] font-bold text-indigo-600 border border-indigo-100">
                             {rt.score}
                           </div>
                         </div>
                       )) : (
                         <Typography variant="body-xs" className="text-slate-400 italic">No related validated tests detected</Typography>
                       )}
                     </div>
                   </div>
               </div>
            </div>
          ) : showDocumentInsights ? (
            <div className="space-y-6">
               <div className="grid grid-cols-2 gap-6 items-start">
                   <div className="p-4 bg-slate-50/50 rounded-xl border border-slate-100 shadow-none overflow-hidden h-full">
                      <div className="space-y-3">
                         <Typography variant="body-xs" className="text-slate-700 leading-relaxed">
                           Past diagnoses and medications extracted across documents indicate a <span className="text-primary tracking-tight font-medium">treatment gap</span> in the last 6 months.
                         </Typography>
                         
                         <button 
                           onClick={() => setIsHistoryModalOpen(true)}
                           className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400 hover:text-primary transition-colors group cursor-pointer"
                         >
                           Diagnosis Timeline 
                           <ArrowRight size={10} className="group-hover:translate-x-0.5 transition-transform" />
                         </button>
                      </div>
                   </div>
                   <div className="pt-0!">
                      <CorrelatedExtractsList extractions={supportingEvidence} onNavigate={onNavigateToSource} />
                   </div>
               </div>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="p-4 bg-slate-50/50 rounded-xl border border-slate-100 space-y-4">
                    <InsightSectionHeader icon={Tag} label="Tag Saturation" />
                    <div className="space-y-3 pt-1">
                      {tagCounts.length > 0 ? tagCounts.map((tc, idx) => (
                        <div key={idx} className="space-y-1.5">
                          <div className="flex justify-between items-center text-xs">
                            <span className="font-medium text-slate-700">{tc.tag}</span>
                            <span className="text-slate-400 font-bold">{tc.count} items</span>
                          </div>
                          <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                            <motion.div 
                              initial={{ width: 0 }}
                              animate={{ width: `${Math.min((tc.count / (allSnippets.length || 1)) * 100 * 5, 100)}%` }}
                              className="h-full bg-primary"
                            />
                          </div>
                        </div>
                      )) : (
                        <Typography variant="body-sm" className="text-slate-400 italic">No tag correlations found</Typography>
                      )}
                    </div>
                  </div>

                  <div className="p-4 bg-slate-50/50 rounded-xl border border-slate-100 space-y-4">
                    <InsightSectionHeader icon={Activity} label={isAssessment ? "Score Trajectory" : "Frequency Trend"} />
                    <InsightTrendChart data={chartData} />
                  </div>

                  
              </div>

              <CorrelatedExtractsList extractions={supportingEvidence} onNavigate={onNavigateToSource} />
            </div>
          )}
        </div>
       </div>
       <div className="flex items-center justify-between px-6 py-4 border-t border-divider z-10 relative bg-white">
          <Typography variant="label-micro" className="text-slate-500">Was this insight useful?</Typography>
          <div className="flex gap-2">
            <button className="p-1.5 rounded-full hover:bg-green-50 text-slate-400 hover:text-green-600 transition-colors">
              <ThumbsUp size={14} />
            </button>
            <button className="p-1.5 rounded-full hover:bg-red-50 text-slate-400 hover:text-red-600 transition-colors">
              <ThumbsDown size={14} />
            </button>
          </div>
        </div>
    </Card>

    <Modal
      isOpen={isHistoryModalOpen}
      onClose={() => setIsHistoryModalOpen(false)}
      title="Diagnosis Timeline"
      width={480}
    >
      <div className="space-y-6 py-2">
        <div className="grid grid-cols-1 gap-6">
           <DataPoint 
             label="2023" 
             value={<div className="text-slate-800 font-medium pb-2 border-b border-slate-100">MDD Diagnosis (Dr. Smith)</div>} 
           />
           <DataPoint 
             label="2024" 
             value={<div className="text-slate-800 font-medium">Sertraline 50mg prescribed</div>} 
           />
        </div>
      </div>
    </Modal>
    </>
  );
}

function LowScoreWarningBanner({ score, type, badgeType = 'relevance' }: { score?: string, type: string, badgeType?: 'relevance' | 'confidence' | 'impact' }) {
  if (!score || parseFloat(score) >= 0.4) return null;
  
  const label = type === 'session' ? 'Session' : 
                type === 'tag' ? 'Tag Group' : 
                type === 'criteria' ? 'Finding' :
                type === 'nextstep' ? 'Clinical Plan Item' :
                'Evidence Item';
  
  const title = badgeType === 'relevance' ? 'Low Relevance Warning' : (badgeType === 'confidence' ? 'Low Confidence Warning' : 'Low Impact Warning');

  const getDescription = () => {
    if (badgeType === 'confidence') {
      return `The automated extraction has flagged this ${label.toLowerCase()} as having low assessment confidence. Please verify the source material to ensure this finding meets the clinical threshold for inclusion.`;
    }
    if (badgeType === 'impact') {
      return `This clinical plan item has been flagged as having low potential impact. Consider if this next step is necessary for resolving diagnostic ambiguity or if a higher-impact alternative should be prioritized.`;
    }
    return `The automated extraction has flagged this ${label.toLowerCase()} as having low diagnostic relevance. Please verify if these observations should be included in the clinical rationale.`;
  };

  return (
    <div className="p-4 bg-rose-50 border border-rose-200 rounded-lg flex items-start gap-3">
        <Info size={20} className="shrink-0 text-slate-900 mt-0.5" />
        <div className="space-y-1">
            <Typography variant="body" className="font-semibold text-slate-900">{title}</Typography>
            <Typography variant="body-sm" className="text-slate-900/90">
                {getDescription()}
            </Typography>
        </div>
    </div>
  );
}

export function EvidenceWorkspace({ 
  onViewProfile, 
  onNavigateToAssessments,
  onNavigateToDocuments,
  onNavigateToSession,
  onUnlockReport,
  clientId = "125566"
}: { 
  onViewProfile?: () => void, 
  onNavigateToAssessments?: () => void,
  onNavigateToDocuments?: () => void,
  onNavigateToSession?: (session: any) => void,
  onUnlockReport?: () => void,
  clientId?: string
}) {
  const { flags } = useFeatureFlags();

  const getEvidenceBadgeProps = (type?: string, status?: string, context?: string) => {
    const normalizedType = type?.toString()?.toLowerCase();
    const normalizedContext = context?.toString()?.toLowerCase();
    
    // Context-based overrides (e.g. from Documents or Assessments) take precedence
    // Default subtype mapping (primarily for Sessions)
    if (normalizedType === 'verbatim') {
      return {
        status: status || 'processing',
        label: 'Verbatim',
        className: 'bg-secondary-focus text-secondary-focus-text border-0'
      };
    }
    
    if (normalizedType === 'behavioural') {
      return {
        status: status || 'completed',
        label: 'Behavioural',
        className: 'bg-secondary-balance text-secondary-balance-text border-0'
      };
    }

    if (normalizedType === 'qualitative' || normalizedType === 'observation' || normalizedContext === 'assessment' || normalizedType === 'assessment') {
      return {
        status: status || 'ready',
        label: 'Observation',
        className: 'bg-secondary-sleep text-secondary-sleep-text border-0'
      };
    }
    
    if (normalizedType === 'extract' || normalizedType === 'document' || normalizedContext === 'document') {
      return {
        status: status || 'uploaded',
        label: 'Extract',
        className: 'bg-secondary-connection text-secondary-connection-text border-0'
      };
    }
    
    return {
      status: status || 'completed',
      label: type || 'Finding',
      className: 'bg-slate-100 text-slate-900 border-0'
    };
  };

  const RelevanceBadgeLocal = ({ score }: { score?: string | number }) => {
    if (!score) return null;
    const s = typeof score === 'string' ? parseFloat(score) : score;
    if (isNaN(s)) return <Badge variant="outline" className="text-[10px] font-bold text-slate-500 uppercase h-5 px-1.5">{score}</Badge>;
    
    return (
      <RelevanceBadge 
        relevance={mapScoreToRelevance(s)}
        className="h-5 px-2 text-[10px]"
        showIcon={false}
      />
    );
  };
  const { setAcceptedMappings, conflicts } = useWorkspaceAlerts();

  const clientData = (MOCK_CLIENT_DATA as any)[clientId];
  const sessions = clientData?.sessions || [];
  
  const [localEvidenceItems, setLocalEvidenceItems] = useState(MOCK_EVIDENCE_ITEMS);
  const [localSessions, setLocalSessions] = useState<any[]>(sessions);

  // Sync localSessions when clientId changes
  React.useEffect(() => {
    setLocalSessions(clientData?.sessions || []);
  }, [clientId, clientData]);

  const [activeSessionId, setActiveSessionId] = useState<string | null>(sessions[0]?.id || null);
  const [activeItemLabel, setActiveItemLabel] = useState<string | null>(null);
  const [activeType, setActiveType] = useState<'session' | 'criteria' | 'nextstep' | 'assessment' | 'document' | 'tag' | 'evidence_item'>('evidence_item');
  const [groupByUI, setGroupByUI] = useState<'source' | 'tag' | 'item'>('item');
  const groupBy = flags.FEATURE_HIDE_EVIDENCE_BY_TAG ? 'source' : groupByUI;
  
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isModifyOpen, setIsModifyOpen] = useState(false);
  const [isModifyItemOpen, setIsModifyItemOpen] = useState(false);
  const [isAddEvidenceTypeOpen, setIsAddEvidenceTypeOpen] = useState(false);
  const [addEvidenceType, setAddEvidenceType] = useState<'session' | 'assessment' | 'document' | 'criteria' | 'nextstep'>('criteria');
  const [isAddMode, setIsAddMode] = useState(false);
  const [isSkipOpen, setIsSkipOpen] = useState(false);
  const [isConflictModalOpen, setIsConflictModalOpen] = useState(false);
  const [hasSkippedConflicts, setHasSkippedConflicts] = useState(false);
  const [deferredItems, setDeferredItems] = useState<string[]>([]);
  const [acceptedItems, setAcceptedItems] = useState<string[]>([]);
  const [rejectedItems, setRejectedItems] = useState<Record<string, string>>({});

  const [showToast, setShowToast] = useState(false);
  const [isFrictionOpen, setIsFrictionOpen] = useState(false);
  const [isTraceabilityHovered, setIsTraceabilityHovered] = useState<string | null>(null);

  const [activeAction, setActiveAction] = useState<'accept' | 'reject' | 'modify' | 'defer' | null>(null);
  const [rationale, setRationale] = useState("");
  const rationaleRef = useRef<HTMLTextAreaElement>(null);

  const handleItemSelect = (id: string, type: 'session' | 'criteria' | 'nextstep' | 'assessment' | 'document' | 'tag' | 'evidence_item') => {
    if (type === 'session') {
      setActiveType('session');
      setActiveSessionId(id);
      setActiveItemLabel(null);
    } else {
      setActiveType(type);
      setActiveItemLabel(id);
      setActiveSessionId(null);
    }
  };

  const handleTagClick = (tag: string, e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    const slug = tag.toLowerCase().trim();
    setActiveType('tag');
    setActiveItemLabel(`tag-${slug}`);
    setActiveSessionId(null);
  };

  const handleSourceClick = (srcId?: string, e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (!srcId) return;
    
    // Check what kind of source it is
    const isSession = localSessions.some(s => s.id === srcId);
    const isAssessment = (clientData?.assessments || MOCK_ASSESSMENTS).some((a: any) => a.id === srcId);
    const isDocument = MOCK_DOCUMENTS.some(d => d.id === srcId);

    if (isSession) {
      setActiveType('session');
      setActiveSessionId(srcId);
    } else if (isAssessment) {
      setActiveType('assessment');
      setActiveItemLabel(srcId);
      setActiveSessionId(null);
    } else if (isDocument) {
      setActiveType('document');
      setActiveItemLabel(srcId);
      setActiveSessionId(null);
    }
  };

  // Derived data
  const criteriaItems = localEvidenceItems.filter(i => i.type === 'criteria');
  const nextStepItems = localEvidenceItems.filter(i => i.type === 'nextstep');
  const assessmentItems = localEvidenceItems.filter(i => i.type === 'assessment');
  const documentItems = localEvidenceItems.filter(i => i.type === 'document');

  const { tagGroups, allEvidenceSnippets } = useGroupedEvidence(localSessions, assessmentItems, documentItems);
  const currentSession = localSessions.find((s: any) => s.id === activeSessionId);

  const derivedAcceptedItems = React.useMemo(() => {
    let result = [...acceptedItems];
    if (flags.FEATURE_IMPLICIT_GROUP_ACCEPTANCE) {
       localSessions.forEach((s: any) => {
         const sessionSnippets = allEvidenceSnippets.filter(snip => snip.sessionId === s.id);
         if (sessionSnippets.length > 0 && sessionSnippets.every(snip => acceptedItems.includes(snip.id))) {
            result.push(s.id);
         }
       });
       assessmentItems.forEach(a => {
         const id = a.id || a.label;
         const sessionSnippets = allEvidenceSnippets.filter(snip => snip.sessionId === id);
         if (sessionSnippets.length > 0 && sessionSnippets.every(snip => acceptedItems.includes(snip.id))) {
            result.push(id);
         }
       });
       documentItems.forEach(d => {
         const id = d.id || d.label;
         const sessionSnippets = allEvidenceSnippets.filter(snip => snip.sessionId === id);
         if (sessionSnippets.length > 0 && sessionSnippets.every(snip => acceptedItems.includes(snip.id))) {
            result.push(id);
         }
       });
       tagGroups.forEach(tg => {
         if (tg.findings.length > 0 && tg.findings.every((f: any) => acceptedItems.includes(f.id))) {
            result.push(tg.id);
         }
       });
    }
    return result;
  }, [acceptedItems, flags.FEATURE_IMPLICIT_GROUP_ACCEPTANCE, localSessions, allEvidenceSnippets, tagGroups, assessmentItems, documentItems]);

  const derivedPartiallyAcceptedItems = React.useMemo(() => {
    let result: string[] = [];
    if (!flags.FEATURE_IMPLICIT_GROUP_ACCEPTANCE) return result;

    localSessions.forEach((s: any) => {
      const sessionSnippets = allEvidenceSnippets.filter(snip => snip.sessionId === s.id);
      const someAcceptedOrRejected = sessionSnippets.some(snip => acceptedItems.includes(snip.id) || !!rejectedItems[snip.id]);
      const allAccepted = sessionSnippets.length > 0 && sessionSnippets.every(snip => acceptedItems.includes(snip.id));
      const allRejected = sessionSnippets.length > 0 && sessionSnippets.every(snip => !!rejectedItems[snip.id]);
      if (someAcceptedOrRejected && !allAccepted && !allRejected) {
         result.push(s.id);
      }
    });
    assessmentItems.forEach(a => {
      const id = a.id || a.label;
      const sessionSnippets = allEvidenceSnippets.filter(snip => snip.sessionId === id);
      const someAcceptedOrRejected = sessionSnippets.some(snip => acceptedItems.includes(snip.id) || !!rejectedItems[snip.id]);
      const allAccepted = sessionSnippets.length > 0 && sessionSnippets.every(snip => acceptedItems.includes(snip.id));
      const allRejected = sessionSnippets.length > 0 && sessionSnippets.every(snip => !!rejectedItems[snip.id]);
      if (someAcceptedOrRejected && !allAccepted && !allRejected) {
         result.push(id);
      }
    });
    documentItems.forEach(d => {
      const id = d.id || d.label;
      const sessionSnippets = allEvidenceSnippets.filter(snip => snip.sessionId === id);
      const someAcceptedOrRejected = sessionSnippets.some(snip => acceptedItems.includes(snip.id) || !!rejectedItems[snip.id]);
      const allAccepted = sessionSnippets.length > 0 && sessionSnippets.every(snip => acceptedItems.includes(snip.id));
      const allRejected = sessionSnippets.length > 0 && sessionSnippets.every(snip => !!rejectedItems[snip.id]);
      if (someAcceptedOrRejected && !allAccepted && !allRejected) {
         result.push(id);
      }
    });
    tagGroups.forEach(tg => {
      const someAcceptedOrRejected = tg.findings.some((f: any) => acceptedItems.includes(f.id) || !!rejectedItems[f.id]);
      const allAccepted = tg.findings.length > 0 && tg.findings.every((f: any) => acceptedItems.includes(f.id));
      const allRejected = tg.findings.length > 0 && tg.findings.every((f: any) => !!rejectedItems[f.id]);
      if (someAcceptedOrRejected && !allAccepted && !allRejected) {
         result.push(tg.id);
      }
    });
    return result;
  }, [acceptedItems, rejectedItems, flags.FEATURE_IMPLICIT_GROUP_ACCEPTANCE, localSessions, allEvidenceSnippets, tagGroups, assessmentItems, documentItems]);

  // Sync state when client changes
  React.useEffect(() => {
    if (groupBy === 'item' && allEvidenceSnippets.length > 0) {
      setActiveItemLabel(allEvidenceSnippets[0].id);
      setActiveType('evidence_item');
      setActiveSessionId(null);
    } else if (groupBy === 'tag' && tagGroups.length > 0) {
      setActiveItemLabel(tagGroups[0].id);
      setActiveType('tag');
      setActiveSessionId(null);
    } else if (localSessions.length > 0) {
      setActiveSessionId(localSessions[0].id);
      setActiveType('session');
      setActiveItemLabel(null);
    } else if (criteriaItems.length > 0) {
      setActiveType('criteria');
      setActiveItemLabel(criteriaItems[0].label);
      setActiveSessionId(null);
    }
  }, [clientId, localSessions.length, criteriaItems.length, allEvidenceSnippets.length, tagGroups.length, groupBy]);

  React.useEffect(() => {
    if (clientData?.allAccepted) {
      const allRequired = [
        ...localSessions.map((s:any) => s.id),
        ...criteriaItems.map(i => i.label),
        ...assessmentItems.map(i => i.label),
        ...documentItems.map(i => i.label),
        ...tagGroups.map(t => t.id),
        ...allEvidenceSnippets.map(i => i.id)
      ];
      setAcceptedItems(allRequired);
      
      // Also sync mappings for analysis
      const mappings = [
        ...criteriaItems.map(i => ({ id: i.label, label: i.label, confidence: parseFloat(i.score) || 0 })),
        ...assessmentItems.map(i => ({ id: i.label, label: i.label, confidence: parseFloat(i.score) || 0 })),
        ...documentItems.map(i => ({ id: i.label, label: i.label, confidence: parseFloat(i.score) || 0 }))
      ];
      setAcceptedMappings(mappings);
    } else {
      setAcceptedItems([]);
      setAcceptedMappings([]);
    }
    // Only run when client ID changes to avoid clearing manual progress
  }, [clientId, localSessions.length, tagGroups.length]);
  
  const currentList = activeType === 'session' ? [] : (
    activeType === 'tag' ? tagGroups : (
      activeType === 'evidence_item' ? allEvidenceSnippets : (
        activeType === 'criteria' ? criteriaItems : (
          activeType === 'assessment' ? assessmentItems : (
            activeType === 'document' ? documentItems : nextStepItems
          )
        )
      )
    )
  );

  const currentItem = activeType === 'session' 
    ? (currentSession ? { ...currentSession, type: 'session', label: currentSession.focus, findings: currentSession.evidence } : null) 
    : (activeType === 'evidence_item' 
        ? allEvidenceSnippets.find(i => i.id === activeItemLabel) 
        : currentList.find(i => (i.id || i.label) === activeItemLabel)) || null;

  const currentItemTags = Array.from(new Set([
    ...((currentItem as any)?.tags || []),
    ...((currentItem as any)?.findings || []).flatMap((f: any) => 
      Array.isArray(f.tags) ? f.tags : (f.tag || '').split(',').map((t: string) => t.trim()).filter(Boolean)
    )
  ]));

  const removeSnippet = (snippetId: string) => {
    // Avoid removing if ID is missing (shouldn't happen with valid data)
    if (!snippetId) return;

    // 1. Update localSessions
    setLocalSessions(prev => prev.map(s => ({
      ...s,
      evidence: s.evidence?.filter((f: any) => (f.id || f.text) !== snippetId)
    })));

    // 2. Update localEvidenceItems (assessments and documents)
    setLocalEvidenceItems(prev => prev.map(item => ({
      ...item,
      findings: item.findings?.filter((f: any) => (f.id || f.text) !== snippetId)
    })));

    // 3. Clear active item if it was the one being removed
    if (activeItemLabel === snippetId) {
      setActiveItemLabel(null);
    }
    
    setShowToast(true);
    setTimeout(() => setShowToast(false), 2500);
  };

  const [isAnalysisModalOpen, setIsAnalysisModalOpen] = useState(false);

  const requiredItems = [
    ...(groupBy === 'source' ? [
      ...localSessions.map((s:any) => s.id),
      ...assessmentItems.map(i => i.label),
      ...documentItems.map(i => i.label)
    ] : groupBy === 'tag' ? tagGroups.map(t => t.id) : allEvidenceSnippets.map(i => i.id)),
    ...criteriaItems.map(i => i.label)
  ];
  const totalRequiredItems = requiredItems.length;

  const currentRequiredProgress = requiredItems.filter(id => 
    derivedAcceptedItems.includes(id) || !!rejectedItems[id]
  ).length;

  const isAllRequiredReviewed = clientData?.allAccepted || currentRequiredProgress === totalRequiredItems;

  const isCriteria = activeType === 'criteria';
  const isNextStep = activeType === 'nextstep';
  const isAssessment = activeType === 'assessment';
  const isDocument = activeType === 'document';
  const isTag = activeType === 'tag';
  const isEvidenceItem = activeType === 'evidence_item';
  const itemConfidence = currentItem ? parseFloat(currentItem.score) : 0;
  const activeId = activeType === 'session' ? activeSessionId : activeItemLabel;

  const requiresRationale = (action: 'accept' | 'reject' | 'modify' | 'defer') => {
    if (action === 'reject') return true;
    return false;
  };

  const handleActionClick = (action: 'accept' | 'reject' | 'modify' | 'defer') => {
    if (requiresRationale(action)) {
      setActiveAction(action);
      setRationale("");
      setTimeout(() => rationaleRef.current?.focus(), 50);
    } else {
      if (action === 'accept') handleAccept();
      if (action === 'modify') {
        if (activeType === 'evidence_item') {
          setIsModifyItemOpen(true);
        } else {
          setIsModifyOpen(true);
        }
      }
      if (action === 'defer') handleDefer();
    }
  };

  const commitAction = () => {
    if (activeAction === 'accept') handleAccept();
    else if (activeAction === 'reject') {
        const id = activeType === 'session' ? activeSessionId : activeItemLabel;
        if (id) {
          setRejectedItems({ ...rejectedItems, [id]: rationale });
          autoAdvance();
        }
    } else if (activeAction === 'defer') handleDefer();
    
    setActiveAction(null);
    setRationale("");
  };

  const autoAdvance = () => {
    const id = activeType === 'session' ? activeSessionId : activeItemLabel;
    if (!id) return;

    setTimeout(() => {
      if (activeType === 'session') {
        const currentIndex = sessions.findIndex((s: any) => s.id === activeSessionId);
        const nextSession = sessions.slice(currentIndex + 1).find((s: any) => 
          !derivedAcceptedItems.includes(s.id) && 
          !rejectedItems[s.id] && 
          !deferredItems.includes(s.id)
        ) || sessions[currentIndex + 1] || null;
        
        if (nextSession) {
          setActiveSessionId(nextSession.id);
        } else {
          // Move to criteria if no more sessions
          if (criteriaItems.length > 0) {
            setActiveType('criteria');
            setActiveItemLabel(criteriaItems[0].label);
            setActiveSessionId(null);
          }
        }
      } else {
        const currentIndex = currentList.findIndex(i => (i.id || i.label) === activeItemLabel);
        
        const nextItem = currentList.slice(currentIndex + 1).find(i => 
          !derivedAcceptedItems.includes(i.id || i.label) && 
          !rejectedItems[i.id || i.label] && 
          !deferredItems.includes(i.id || i.label)
        ) || currentList[currentIndex + 1] || null;
        
        if (nextItem) {
          setActiveItemLabel(nextItem.id || nextItem.label);
        } else if (activeType === 'evidence_item' && criteriaItems.length > 0) {
          setActiveType('criteria');
          setActiveItemLabel(criteriaItems[0].label);
        } else if (activeType === 'tag' && criteriaItems.length > 0) {
          setActiveType('criteria');
          setActiveItemLabel(criteriaItems[0].label);
        } else if (activeType === 'criteria' && assessmentItems.length > 0) {
          setActiveType('assessment');
          setActiveItemLabel(assessmentItems[0].label);
        } else if (activeType === 'assessment' && documentItems.length > 0) {
          setActiveType('document');
          setActiveItemLabel(documentItems[0].label);
        } else if (activeType === 'document' && nextStepItems.length > 0) {
          setActiveType('nextstep');
          setActiveItemLabel(nextStepItems[0].label);
        }
      }
    }, 1500);
  };

  const handleDefer = () => {
    const id = activeType === 'session' ? activeSessionId : activeItemLabel;
    if (id && !deferredItems.includes(id)) {
        setDeferredItems([...deferredItems, id]);
        autoAdvance();
    }
  };

  const handleRestore = (label: string) => {
    setDeferredItems(deferredItems.filter(l => l !== label));
    if (activeType === 'session') setActiveSessionId(label);
    else setActiveItemLabel(label);
  };

  const handleUndoAccept = () => {
    const id = activeType === 'session' ? activeSessionId : activeItemLabel;
    if (!id) return;
    setAcceptedItems(prev => prev.filter(l => l !== id));
    if (activeType !== 'session') {
      setAcceptedMappings((prev: any[]) => prev.filter(m => m.id !== id));
    }
  };

  const handleUndoReject = () => {
    const id = activeType === 'session' ? activeSessionId : activeItemLabel;
    if (!id) return;
    setRejectedItems(prev => {
       const copy = { ...prev };
       delete copy[id];
       return copy;
    });
  };

  const handleAccept = () => {
    const id = activeType === 'session' ? activeSessionId : activeItemLabel;
    if (!id) return;

    if (flags.FEATURE_UX_COGNITIVE_FRICTION_ON_ACCEPT && !derivedAcceptedItems.includes(id)) {
      setIsFrictionOpen(true);
      return;
    }
    
    confirmAccept(id);
  };

  const confirmAccept = (id: string) => {
    let newAcceptedIds = [id];

    // Auto-accept child items if we are accepting a group
    if (activeType === 'session' || activeType === 'assessment' || activeType === 'document') {
      const snippetsForSource = allEvidenceSnippets.filter(s => s.sessionId === id).map(s => s.id);
      newAcceptedIds = [...newAcceptedIds, ...snippetsForSource];
    } else if (activeType === 'tag') {
      const tagGroup = tagGroups.find(t => t.id === id);
      if (tagGroup) {
        const snippetsForTag = tagGroup.findings.map((f: any) => f.id);
        newAcceptedIds = [...newAcceptedIds, ...snippetsForTag];
      }
    }

    setAcceptedItems(prev => {
      const toAdd = newAcceptedIds.filter(newId => !prev.includes(newId));
      if (toAdd.length > 0) {
        return [...prev, ...toAdd];
      }
      return prev;
    });
    
    if (activeType !== 'session' && activeItemLabel) {
      setAcceptedMappings((prev: any[]) => {
        if (prev.find(m => m.id === activeItemLabel)) return prev;
        return [...prev, { id: activeItemLabel, label: activeItemLabel, confidence: itemConfidence || 0 }];
      });
    }

    autoAdvance();
    setIsFrictionOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-gray-50/50">
      <div className={cn("px-5 py-6 border-b border-divider", isSidebarCollapsed ? "flex items-center justify-center" : "")}>
        {!isSidebarCollapsed ? (
          <div className="flex flex-col gap-2 w-full">
            <div className="flex items-center justify-between">
              <Typography variant="h4" className="font-sans text-[20px] font-medium text-slate-800">Review Queue</Typography>
              <Button 
                variant="ghost" 
                size="icon" 
                onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
                className="h-8 w-8 text-text-secondary shrink-0"
                title="Collapse Sidebar"
              >
                <ChevronLeft size={18} />
              </Button>
            </div>
            {!flags.FEATURE_HIDE_EVIDENCE_BY_TAG && (
              <div className="flex p-1 bg-gray-200/50 rounded-lg w-full mt-2">
                 <button
                    className={cn("flex-1 text-xs font-semibold py-1.5 rounded-md transition-all text-center", groupBy === 'item' ? "bg-white text-slate-800 shadow-sm" : "text-slate-500 hover:text-slate-700")}
                    onClick={() => {
                        setGroupByUI('item'); 
                        if (activeType === 'session' || activeType === 'assessment' || activeType === 'document' || activeType === 'tag') {
                          if (allEvidenceSnippets.length > 0) {
                            setActiveType('evidence_item'); setActiveItemLabel(allEvidenceSnippets[0].id); setActiveSessionId(null);
                          }
                        }
                    }}
                 >By Item</button>
                  <button
                    className={cn("flex-1 text-xs font-semibold py-1.5 rounded-md transition-all text-center", groupBy === 'source' ? "bg-white text-slate-800 shadow-sm" : "text-slate-600 hover:text-slate-700")}
                    onClick={() => {
                        setGroupByUI('source'); 
                        if (activeType === 'tag') {
                          if (localSessions.length > 0) {
                            setActiveType('session'); setActiveSessionId(localSessions[0].id); setActiveItemLabel(null);
                          }
                        }
                    }}
                 >By Source</button>
                  <button
                    className={cn("flex-1 text-xs font-semibold py-1.5 rounded-md transition-all text-center", groupBy === 'tag' ? "bg-white text-slate-800 shadow-sm" : "text-slate-500 hover:text-slate-700")}
                    onClick={() => {
                        setGroupByUI('tag'); 
                        if (activeType === 'session' || activeType === 'assessment' || activeType === 'document' || activeType === 'evidence_item') {
                          if (tagGroups.length > 0) {
                            setActiveType('tag'); setActiveItemLabel(tagGroups[0].id); setActiveSessionId(null);
                          }
                        }
                    }}
                 >By Tag</button>
              </div>
            )}
          </div>
        ) : (
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
            className="h-8 w-8 text-text-secondary mx-auto"
            title="Expand Sidebar"
          >
            <ChevronRight size={18} />
          </Button>
        )}
      </div>
      
      {!isSidebarCollapsed && (
        <div className="flex-1 overflow-y-auto p-3">
          {/* Evidence Category */}
          {groupBy === 'source' ? (
            <ReviewCategory 
              title={flags.FEATURE_HIDE_EVIDENCE_BY_TAG ? `Evidence (${localSessions.length + assessmentItems.length + documentItems.length})` : `Evidence by Source (${localSessions.length + assessmentItems.length + documentItems.length})`}
              items={[
                ...localSessions.map((s: any) => ({ label: s.focus || "Clinical Snapshot", score: s.score || "0.98", type: "session", id: s.id, hasConflict: s.hasConflict })),
                ...assessmentItems,
                ...documentItems
              ]}
              activeType={activeType}
              activeItemLabel={activeType === 'session' ? activeSessionId : activeItemLabel}
              deferredItems={deferredItems}
              acceptedItems={derivedAcceptedItems}
              partiallyAcceptedItems={derivedPartiallyAcceptedItems}
              rejectedItems={rejectedItems}
              onSelect={(id, type) => {
                if (type === 'session') {
                   setActiveSessionId(id);
                } else {
                   setActiveItemLabel(id);
                   setActiveSessionId(null);
                }
                setActiveType(type as any);
              }}
            >
              <Button 
                variant="outline" 
                size="sm" 
                className="w-full mt-2 text-[#06302c] border-[#06302c] hover:bg-[#06302c]/5 h-8 flex items-center justify-center gap-2 rounded-lg"
                onClick={() => setIsAddEvidenceTypeOpen(true)}
              >
                <Plus size={14} /> Add Evidence
              </Button>
            </ReviewCategory>
          ) : groupBy === 'tag' ? (
            <ReviewCategory 
              title={`Evidence by Tag (${tagGroups.length})`}
              items={tagGroups}
              activeType={activeType}
              activeItemLabel={activeItemLabel}
              deferredItems={deferredItems}
              acceptedItems={derivedAcceptedItems}
              partiallyAcceptedItems={derivedPartiallyAcceptedItems}
              rejectedItems={rejectedItems}
              onSelect={(id, type) => {
                  setActiveItemLabel(id);
                  setActiveSessionId(null);
                  setActiveType(type as any);
              }}
            >
              <Button 
                variant="outline" 
                size="sm" 
                className="w-full mt-2 text-[#06302c] border-[#06302c] hover:bg-[#06302c]/5 h-8 flex items-center justify-center gap-2 rounded-lg"
                onClick={() => setIsAddEvidenceTypeOpen(true)}
              >
                <Plus size={14} /> Add Evidence
              </Button>
            </ReviewCategory>
          ) : (
            <ReviewCategory 
              title={`Evidence by Item (${allEvidenceSnippets.length})`}
              items={allEvidenceSnippets.map(f => ({
                id: f.id,
                label: f.text,
                type: 'evidence_item' as const,
                score: f.score || "0.95",
                sessionSource: f.sourceSession,
                timestamp: f.timestamp,
                isUserGenerated: f.isUserGenerated
              }))}
              activeType={activeType}
              activeItemLabel={activeItemLabel}
              deferredItems={deferredItems}
              acceptedItems={acceptedItems}
              partiallyAcceptedItems={derivedPartiallyAcceptedItems}
              rejectedItems={rejectedItems}
              onSelect={(id, type) => {
                  setActiveItemLabel(id);
                  setActiveSessionId(null);
                  setActiveType(type as any);
              }}
            >
              <Button 
                variant="outline" 
                size="sm" 
                className="w-full mt-2 text-[#06302c] border-[#06302c] hover:bg-[#06302c]/5 h-8 flex items-center justify-center gap-2 rounded-lg"
                onClick={() => setIsAddEvidenceTypeOpen(true)}
              >
                <Plus size={14} /> Add Evidence
              </Button>
            </ReviewCategory>
          )}

          {/* Findings Category */}
          <ReviewCategory 
            title={`Clinical Findings (${criteriaItems.length})`}
            items={criteriaItems}
            activeType={activeType}
            activeItemLabel={activeItemLabel}
            deferredItems={deferredItems}
            acceptedItems={derivedAcceptedItems}
            partiallyAcceptedItems={derivedPartiallyAcceptedItems}
            rejectedItems={rejectedItems}
            onSelect={(id, type) => {
              setActiveItemLabel(id);
              setActiveType('criteria');
              setActiveSessionId(null);
            }}
          >
            <Button 
              variant="outline" 
              size="sm" 
              className="w-full mt-2 text-[#06302c] border-[#06302c] hover:bg-[#06302c]/5 h-8 flex items-center justify-center gap-2 rounded-lg"
              onClick={() => {
                setAddEvidenceType('criteria');
                setIsAddMode(true);
                setIsModifyOpen(true);
              }}
            >
              <Plus size={14} /> Add Finding
            </Button>
          </ReviewCategory>

          {/* Next Steps Category */}
          <ReviewCategory 
            title={`Follow-up & Next Steps (${nextStepItems.length})`}
            items={nextStepItems}
            activeType={activeType}
            activeItemLabel={activeItemLabel}
            deferredItems={deferredItems}
            acceptedItems={derivedAcceptedItems}
            partiallyAcceptedItems={derivedPartiallyAcceptedItems}
            rejectedItems={rejectedItems}
            onSelect={(id, type) => {
              setActiveItemLabel(id);
              setActiveType('nextstep');
              setActiveSessionId(null);
            }}
          >
            <Button 
              variant="outline" 
              size="sm" 
              className="w-full mt-2 text-[#06302c] border-[#06302c] hover:bg-[#06302c]/5 h-8 flex items-center justify-center gap-2 rounded-lg"
              onClick={() => {
                setAddEvidenceType('nextstep');
                setIsAddMode(true);
                setIsModifyOpen(true);
              }}
            >
              <Plus size={14} /> Add Next Step
            </Button>
          </ReviewCategory>

          {/* Deferred Items Category */}
          {deferredItems.length > 0 && (
            <CollapsibleSection title={`Deferred Review (${deferredItems.length})`} bg="bg-orange-50" indicatorColor="#f97316">
              {deferredItems.map(id => {
                // Try to find the item in sessions, criteria, assessments, documents or next steps
                const session = localSessions.find((s: any) => s.id === id);
                const criteria = criteriaItems.find(i => i.label === id);
                const assessment = assessmentItems.find(i => i.label === id);
                const document = documentItems.find(i => i.label === id);
                const nextStep = nextStepItems.find(i => i.label === id);
                
                if (session) {
                  return (
                    <ReviewItem 
                      key={id}
                      label={session.focus || "Clinical"} 
                      score={session.score || "0.98"} 
                      type="session"
                      active={activeType === 'session' && activeSessionId === id} 
                      deferred={true} 
                      noStrike={true}
                      accepted={derivedAcceptedItems.includes(id)}
                      rejected={!!rejectedItems[id]}
                      isUserGenerated={false}
                      onClick={() => {
                        setActiveSessionId(id);
                        setActiveType('session');
                        setActiveItemLabel(null);
                      }} 
                    />
                  );
                }
                
                const item = criteria || assessment || document || nextStep;
                if (item) {
                  return (
                    <ReviewItem 
                      key={id}
                      label={item.label} 
                      score={item.score} 
                      type={item.type}
                      active={(activeType === 'criteria' || activeType === 'assessment' || activeType === 'document' || activeType === 'nextstep') && activeItemLabel === id} 
                      deferred={true} 
                      noStrike={true}
                      accepted={derivedAcceptedItems.includes(id)}
                      rejected={!!rejectedItems[id]}
                      isUserGenerated={item.isUserGenerated}
                      onClick={() => {
                        setActiveItemLabel(item.label);
                        setActiveType(item.type as any);
                        setActiveSessionId(null);
                      }} 
                    />
                  );
                }
                return null;
              })}
            </CollapsibleSection>
          )}
        </div>
      )}
    </div>
  );

  const allEvidenceFindingsPool = [
    ...localSessions.flatMap(s => (s.evidence || []).map((ev: any) => ({ ...ev, sourceSession: s.focus }))),
    ...criteriaItems.flatMap(i => (i.findings || []).map((f: any) => ({ ...f, sourceSession: i.label }))),
    ...assessmentItems.flatMap(i => (i.findings || []).map((f: any) => ({ ...f, sourceSession: i.label }))),
    ...documentItems.flatMap(i => (i.findings || []).map((f: any) => ({ ...f, sourceSession: i.label })))
  ];

  const mainContent = (
    <div className="flex flex-col h-full bg-workspace-bg overflow-hidden relative">
      <AddEvidenceTypeModal 
        isOpen={isAddEvidenceTypeOpen}
        onClose={() => setIsAddEvidenceTypeOpen(false)}
        onSelect={(type) => {
          setAddEvidenceType(type);
          setIsAddEvidenceTypeOpen(false);
          setIsAddMode(true);
          // Only open ModifyModal for criteria/nextstep
          if (type === 'criteria' || type === 'nextstep') {
            setIsModifyOpen(true);
          }
        }}
      />
      
      <CreateSessionModal
        isOpen={isAddMode && addEvidenceType === 'session'}
        onClose={() => setIsAddMode(false)}
        onSessionCreate={(info) => {
          const newId = `new-session-${Date.now()}`;
          const newSession = {
            id: newId,
            date: new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }),
            focus: "New Clinical Session",
            notes: "",
            evidence: []
          };
          setLocalSessions(prev => [...prev, newSession]);
          setActiveSessionId(newId);
          setActiveType('session');
          setActiveItemLabel(null);
          setIsAddMode(false);
          setShowToast(true);
          setTimeout(() => setShowToast(false), 2500);
        }}
      />

      <StartAssessmentModal
        isOpen={isAddMode && addEvidenceType === 'assessment'}
        onClose={() => setIsAddMode(false)}
        onStart={(assessment) => {
          const newId = `new-assessment-${Date.now()}`;
          const newItem = {
            ...assessment,
            type: 'assessment',
            id: newId,
            label: assessment.name,
            findings: []
          };
          setLocalEvidenceItems(prev => [...prev, newItem]);
          setActiveType('assessment');
          setActiveItemLabel(newId);
          setActiveSessionId(null);
          setIsAddMode(false);
          setShowToast(true);
          setTimeout(() => setShowToast(false), 2500);
        }}
      />

      <UploadDocumentModal
        isOpen={isAddMode && addEvidenceType === 'document'}
        onClose={() => setIsAddMode(false)}
        onUpload={(doc) => {
          const newId = `new-document-${Date.now()}`;
          const newItem = {
            id: newId,
            label: doc.name,
            type: 'document',
            findings: []
          };
          setLocalEvidenceItems(prev => [...prev, newItem]);
          setActiveType('document');
          setActiveItemLabel(newId);
          setActiveSessionId(null);
          setIsAddMode(false);
          setShowToast(true);
          setTimeout(() => setShowToast(false), 2500);
        }}
      />

      <ModifyModal 
        isOpen={isModifyOpen} 
        onClose={() => {
          setIsModifyOpen(false);
          setIsAddMode(false);
        }} 
        item={isAddMode ? null : currentItem} 
        isAddMode={isAddMode}
        addType={isAddMode ? addEvidenceType : 'criteria'}
        allFindingsPool={allEvidenceFindingsPool}
        groupBy={groupBy}
        onSave={(data) => {
          console.log("EvidenceWorkspace: Saving item", data);
          
          if (isAddMode) {
            const newId = `new-${addEvidenceType}-${Date.now()}`;
            const newItem = {
              ...data,
              type: addEvidenceType,
              id: newId
            };
            setLocalEvidenceItems(prev => [...prev, newItem]);
            setActiveType(addEvidenceType as any);
            setActiveItemLabel(newId);
            setActiveSessionId(null);

            // Sync to global mock data
            MOCK_EVIDENCE_ITEMS.push(newItem as any);
          } else if (activeType === 'session' && activeSessionId) {
            setLocalSessions(prev => prev.map(s => 
              s.id === activeSessionId 
                ? { ...s, focus: data.label, tags: data.tags, evidence: data.findings } 
                : s
            ));

            // Sync to global mock data
            if (clientData && clientData.sessions) {
                const globalSession = clientData.sessions.find((s: any) => s.id === activeSessionId);
                if (globalSession) {
                    globalSession.focus = data.label;
                    globalSession.evidence = data.findings;
                    // Note: mapping might be needed if field names differ
                }
            }
          } else if (activeItemLabel) {
            setLocalEvidenceItems(prev => prev.map(i => {
              const matches = (i.id || i.label) === activeItemLabel;
              if (matches) {
                const updated = { 
                    ...i, 
                    label: data.label, 
                    score: data.score, 
                    status: data.status, 
                    tags: data.tags,
                    findings: data.findings,
                    suggestedClinicalFocus: data.suggestedClinicalFocus,
                    impact: data.impact,
                    rationale: data.rationale,
                    reason: data.reason
                };

                // Sync to global mock data
                const globalIdx = (MOCK_EVIDENCE_ITEMS as any[]).findIndex(item => (item.id || item.label) === activeItemLabel);
                if (globalIdx !== -1) {
                    (MOCK_EVIDENCE_ITEMS as any[])[globalIdx] = updated as any;
                }

                return updated;
              }
              return i;
            }));
            
            // If the activeItemLabel matched the id, keep the id. 
            // If it matched the label, update it to the new label in all related state collections.
            const itemToUpdate = localEvidenceItems.find(i => (i.id || i.label) === activeItemLabel);
            if (itemToUpdate && !itemToUpdate.id && data.label && data.label !== activeItemLabel) {
                const oldLabel = activeItemLabel;
                const newLabel = data.label;
                
                setActiveItemLabel(newLabel);
                
                // Update other state collections that might use label as ID
                setDeferredItems(prev => prev.map(id => id === oldLabel ? newLabel : id));
                setAcceptedItems(prev => prev.map(id => id === oldLabel ? newLabel : id));
                if (rejectedItems[oldLabel]) {
                  const newRejected = { ...rejectedItems };
                  newRejected[newLabel] = newRejected[oldLabel];
                  delete newRejected[oldLabel];
                  setRejectedItems(newRejected);
                }
            }
          }

          setIsModifyOpen(false);
          setIsAddMode(false);
          setShowToast(true);
          setTimeout(() => setShowToast(false), 2500);
        }}
        onDelete={(data) => {
          console.log("EvidenceWorkspace: Deleting item", data);
          setIsModifyOpen(false);
          setIsAddMode(false);
          
          if (activeType === 'session' && activeSessionId) {
            setLocalSessions(prev => prev.filter(s => s.id !== activeSessionId));
            setActiveSessionId(null);

            // Sync to global mock data
            if (clientData && clientData.sessions) {
                clientData.sessions = clientData.sessions.filter((s: any) => s.id !== activeSessionId);
            }
          } else if (activeItemLabel) {
            const idToRemove = activeItemLabel;
            setLocalEvidenceItems(prev => prev.filter(i => (i.id || i.label) !== idToRemove));
            
            // Sync to global mock data
            const globalIdx = (MOCK_EVIDENCE_ITEMS as any[]).findIndex(item => (item.id || item.label) === idToRemove);
            if (globalIdx !== -1) {
                (MOCK_EVIDENCE_ITEMS as any[]).splice(globalIdx, 1);
            }

            // Clean up other state collections
            setDeferredItems(prev => prev.filter(id => id !== idToRemove));
            setAcceptedItems(prev => prev.filter(id => id !== idToRemove));
            setRejectedItems(prev => {
              const next = { ...prev };
              delete next[idToRemove];
              return next;
            });
            
            setActiveItemLabel(null);
          }
          
          setShowToast(true);
          setTimeout(() => setShowToast(false), 2500);
        }}
      />

      <CreateClinicalEvidenceModal 
        isOpen={isModifyItemOpen}
        onClose={() => setIsModifyItemOpen(false)}
        context={'session'}
        editingItem={currentItem}
        initialText={(currentItem as any)?.text || currentItem?.label || ""}
        initialTags={(currentItem as any)?.tags || []}
        onCreate={(data) => {
          setIsModifyItemOpen(false);
          setShowToast(true);
          setTimeout(() => setShowToast(false), 2500);
          
          if (activeItemLabel) {
            // Update the evidence item in local state
            // It could be in criteria findings, assessment findings, document findings, or localSessions findings
            
            const updateFindings = (findings: any[]) => {
              if (!findings) return findings;
              return findings.map(f => f.id === activeItemLabel ? { ...f, ...data } : f);
            };

            setLocalSessions(prev => prev.map(s => {
              const hasFinding = s.evidence?.some((f: any) => f.id === activeItemLabel);
              return { 
                ...s, 
                notes: hasFinding ? (data.notes !== undefined ? data.notes : s.notes) : s.notes,
                evidence: updateFindings(s.evidence) 
              };
            }));
            
            // Also update Assessment and Document findings and their notes/description if applicable
            // For now, if the item has `.findings` that match, we will assume we can sync .notes
            setLocalEvidenceItems(prev => prev.map(item => {
              const hasFinding = item.findings?.some((f: any) => f.id === activeItemLabel);
              if (hasFinding && data.notes !== undefined) {
                // Assessment might not have "notes", it has "description". But we'll just set "notes" property
                 return { ...item, notes: data.notes, findings: updateFindings(item.findings) };
              }
              return { ...item, findings: updateFindings(item.findings) };
            }));
          }
        }}
      />

      <SkipNextStepModal isOpen={isSkipOpen} onClose={() => setIsSkipOpen(false)} item={currentItem} onConfirm={handleAccept} />
      <Toast message="Correction saved successfully!" visible={showToast} />
      
      <Modal
        isOpen={isFrictionOpen}
        onClose={() => setIsFrictionOpen(false)}
        title="Intentional Confirmation"
        width={400}
      >
        <div className="space-y-6">
            <div className="flex items-center gap-3 text-orange-600 bg-orange-50 p-4 rounded-xl border border-orange-100">
                <Brain size={24} />
                <Typography variant="body" className="font-semibold">Cognitive Friction Check</Typography>
            </div>
            <Typography variant="body" className="text-slate-600">
                You are about to accept an AI-generated finding. Why do you believe this is accurate?
            </Typography>
            <div className="space-y-2">
                {["Evidence is clear", "Matches my observations", "Corrects an earlier oversight"].map(reason => (
                    <Button 
                        key={reason} 
                        variant="soft" 
                        className="w-full justify-start h-12 text-slate-700 hover:bg-primary/5"
                        onClick={() => activeId && confirmAccept(activeId)}
                    >
                        {reason}
                    </Button>
                ))}
            </div>
            <Button variant="ghost" className="w-full" onClick={() => setIsFrictionOpen(false)}>Cancel</Button>
        </div>
      </Modal>

      {/* Detail Head */}
      <div className="px-8 py-5 border-b border-divider bg-white flex justify-between items-center shrink-0">
        <div className="flex items-center gap-8">
            <Step label="Evidence" num={1} active={activeType === 'session' || activeType === 'evidence_item' || activeType === 'tag'} />
            <div className="w-10 h-px bg-divider" />
            <Step label="Findings Review" num={2} active={activeType === 'criteria' || activeType === 'assessment' || activeType === 'document'} />
            <div className="w-10 h-px bg-divider" />
            <Step label="Clinical Plan" num={3} active={activeType === 'nextstep'} />
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-8 space-y-8 bg-gray-50/30">
        <AnimatePresence mode="wait">
            <motion.div
                key={activeSessionId || activeItemLabel}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-8"
            >
                {!currentItem ? (
                  <div className="flex flex-col items-center justify-center py-20 bg-white border border-dashed border-divider rounded-2xl">
                    <Typography variant="body" className="text-text-disabled italic">Select an item to view details</Typography>
                  </div>
                ) : activeType === 'session' ? (
                  <div className="space-y-8">
                    <div className="flex justify-between items-end border-b border-divider pb-6">
                      <div className="space-y-1">
                        <Typography variant="label-micro" className="text-text-disabled uppercase tracking-[0.2em] font-bold">Clinical Session</Typography>
                        <Typography variant="h3" className="font-serif font-semibold">{currentSession?.focus || "Anxiety Management"}</Typography>
                        <div className="flex items-center gap-3 mt-1">
                          <Typography variant="body-sm" className="text-text-secondary font-medium">
                            <span className="lowercase">{currentSession?.id}</span> • {currentSession?.date}
                          </Typography>
                        </div>
                      </div>
                      <RelevanceBadge 
                        relevance={mapScoreToRelevance(parseFloat((currentItem as any)?.score || '0.95'))} 
                      />
                    </div>

                    <LowScoreWarningBanner score={(currentItem as any)?.score} type="session" badgeType="relevance" />
                      
                      {flags.FEATURE_UX_LONGITUDINAL_EVIDENCE_SYNTHESIS && currentSession?.id === "CS-003" && (
                        <div className="bg-white p-6 rounded-2xl border border-divider space-y-4">
                           <div className="flex items-start justify-between">
                              <div className="space-y-1">
                                <Typography variant="label-micro" className="text-text-disabled uppercase tracking-[0.2em] font-bold block mb-1">
                                  Longitudinal Symptom Baseline
                                </Typography>
                                <Typography variant="h4" className="font-sans font-bold flex items-center gap-2">
                                  Symptom: Social Withdrawal
                                </Typography>
                              </div>
                           </div>
                           <div className="h-40 w-full pt-4 border-b border-divider mb-2">
                             <ResponsiveContainer width="100%" height="100%">
                               <LineChart data={[
                                 { name: 'Jan 25', value: 40, label: "Jan 2025: Low Concern" },
                                 { name: 'Jun 25', value: 80, label: "Jun 2025: High Concern" },
                                 { name: 'May 26', value: 60, label: "May 2026: Mid-Range" }
                               ]} margin={{ top: 10, right: 20, left: 20, bottom: 0 }}>
                                 <XAxis 
                                   dataKey="name" 
                                   axisLine={false} 
                                   tickLine={false} 
                                   tick={{ fontSize: 10, fontWeight: 'bold', fill: '#94a3b8' }} 
                                   dy={10}
                                   padding={{ left: 10, right: 10 }}
                                 />
                                 <YAxis hide domain={[0, 100]} />
                                 <Tooltip 
                                   content={({ active, payload }) => {
                                     if (active && payload && payload.length) {
                                       return (
                                         <div className="bg-slate-800 text-white text-[10px] py-1 px-2 rounded whitespace-nowrap">
                                           {payload[0].payload.label}
                                         </div>
                                       );
                                     }
                                     return null;
                                   }}
                                 />
                                 <Line 
                                   type="monotone" 
                                   dataKey="value" 
                                   stroke="#3b82f6" 
                                   strokeWidth={2} 
                                   dot={{ r: 4, strokeWidth: 2, fill: '#fff', stroke: '#3b82f6' }} 
                                   activeDot={{ r: 6, strokeWidth: 0, fill: '#3b82f6' }} 
                                 />
                               </LineChart>
                             </ResponsiveContainer>
                           </div>
                           <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest pt-2 px-2">
                               Social withdrawal spikes coincided with mid-year exams in 2025
                           </div>
                        </div>
                      )}

                      {flags.FEATURE_UX_WORKFLOW_TRIGGERED_INTERVENTIONS && currentSession?.hasConflict && (
                        <motion.div 
                          initial={{ x: 20, opacity: 0 }}
                          animate={{ x: 0, opacity: 1 }}
                          className="bg-orange-50 border-2 border-orange-200 p-6 rounded-2xl flex gap-4 items-start ring-4 ring-orange-500/10"
                        >
                          <div className="p-3 bg-orange-500 text-white rounded-full shrink-0 animate-pulse">
                            <ShieldAlert size={24} />
                          </div>
                          <div className="space-y-2">
                            <Typography variant="body" className="font-bold text-orange-900">Triggered Evidence Scrutiny</Typography>
                            <Typography variant="body-sm" className="text-orange-800">
                                This session contains evidence that **directly contradicts** the teacher's report from June 2025. 
                                <br/><span className="font-bold">Recommendation:</span> Re-verify the "Social Avoidance" criterion before proceeding.
                            </Typography>
                            <div className="flex gap-2 mt-3">
                                <Button size="xs" variant="brand" className="bg-orange-600 border-none hover:bg-orange-700">Acknowledge Discrepancy</Button>
                                <Button size="xs" variant="outline" className="border-orange-300 text-orange-700 bg-white">View Conflicting Doc</Button>
                            </div>
                          </div>
                        </motion.div>
                      )}

                      <div className="grid grid-cols-1 gap-4">
                      {(currentSession?.evidence || [])
                        .filter((snippet: any) => snippet.included !== false)
                        .length ? (
                        <>
                          <Typography variant="label-micro" className="text-text-disabled uppercase font-bold tracking-wider">Supporting Evidence</Typography>
                          {(currentSession.evidence || [])
                            .filter((snippet: any) => snippet.included !== false)
                            .map((snippet: any) => (
                            <EntityCard 
                              key={snippet.id} 
                              title={snippet.type === 'verbatim' ? `"${snippet.text}"` : snippet.text}
                              titleClassName={['verbatim', 'behavioural'].includes(snippet.type) ? "text-base font-bold leading-relaxed text-slate-800" : "font-bold"}
                              onClick={() => {
                                setActiveType('evidence_item');
                                setActiveItemLabel(snippet.id);
                                setActiveSessionId(null);
                              }}
                              onMouseEnter={() => flags.FEATURE_UX_EVIDENCE_TRACEABILITY_ENHANCEMENT && setIsTraceabilityHovered(snippet.id)}
                              onMouseLeave={() => setIsTraceabilityHovered(null)}
                              statusBadge={
                                <div className="flex items-center gap-2">
                                  <StatusBadge 
                                    {...getEvidenceBadgeProps(snippet.type, snippet.status, 'session')}
                                    showIcon={false}
                                  />
                                  <StatusBadge 
                                    status={snippet.isUserGenerated ? 'user' : 'ai'} 
                                    showIcon={false}
                                  />
                                </div>
                              }
                              metadata={[
                                { 
                                  label: "SOURCE", 
                                  value: (
                                    <button 
                                      onClick={(e) => handleSourceClick(currentSession?.id, e)}
                                      className="hover:underline cursor-pointer text-left focus:outline-none"
                                    >
                                      {currentSession?.focus} • {snippet.timestamp}
                                    </button>
                                  )
                                },
                                ...(Array.isArray(snippet.tags) ? (snippet.tags.length ? [{ 
                                  label: "TAGS", 
                                  value: (
                                    <div className="flex flex-wrap gap-1">
                                      {snippet.tags.map((tag: string) => (
                                        <Badge 
                                          key={tag} 
                                          variant="soft" 
                                          className="px-2 py-0.5 text-xs text-slate-500 font-mono cursor-pointer hover:bg-slate-200"
                                          onClick={(e: React.MouseEvent) => handleTagClick(tag, e)}
                                        >
                                          {tag}
                                        </Badge>
                                      ))}
                                    </div>
                                  ) 
                                }] : []) : (snippet.tag ? [{
                                    label: "TAGS",
                                    value: (
                                        <div className="flex flex-wrap gap-1">
                                          {snippet.tag.split(',').map((t: string) => t.trim()).filter(Boolean).map((tag: string) => (
                                            <Badge 
                                              key={tag} 
                                              variant="soft" 
                                              className="px-2 py-0.5 text-xs text-slate-500 font-mono cursor-pointer hover:bg-slate-200"
                                              onClick={(e: React.MouseEvent) => handleTagClick(tag, e)}
                                            >
                                              {tag}
                                            </Badge>
                                          ))}
                                        </div>
                                      )
                                }] : [])),
                                { 
                                  label: "FRAMEWORK", 
                                  value: snippet.framework
                                }
                              ]}
                              rightAction={
                                <Button 
                                  variant="outline" 
                                  size="sm" 
                                  className="text-[#06302c] border-[#06302c] hover:bg-[#06302c]/5 whitespace-nowrap h-8"
                                  onClick={() => onNavigateToSession && currentSession ? onNavigateToSession(currentSession) : undefined}
                                >
                                  <ExternalLink size={12} className="mr-1.5" /> Jump to Spot
                                </Button>
                              }
                              summary={null}
                            >
                                {isTraceabilityHovered === snippet.id && flags.FEATURE_UX_EVIDENCE_TRACEABILITY_ENHANCEMENT && (
                                    <motion.div 
                                        initial={{ opacity: 0, height: 0 }}
                                        animate={{ opacity: 1, height: 'auto' }}
                                        className="mt-4 p-4 bg-slate-900 text-white rounded-lg text-sm border-l-4 border-primary"
                                    >
                                        <div className="flex items-center gap-2 mb-2 text-slate-400 text-[10px] font-bold uppercase tracking-widest">
                                            <BookOpen size={10} /> Raw Source Extract
                                        </div>
                                        <div className="italic leading-relaxed">
                                            "...the context surrounding this observation indicates {snippet.text.toLowerCase()}. This was recorded during {currentSession?.focus} at {snippet.timestamp}..."
                                        </div>
                                    </motion.div>
                                )}
                            </EntityCard>
                          ))}
                        </>
                      ) : (
                        <div className="py-20 text-center bg-white border border-dashed border-divider rounded-2xl">
                          <Typography variant="body" className="text-text-disabled italic">No snippets found for this session</Typography>
                        </div>
                      )}
                    </div>
                  </div>
                ) : isTag ? (
                  <div className="space-y-8">
                    <div className="flex justify-between items-end border-b border-divider pb-6">
                      <div className="space-y-1">
                        <Typography variant="label-micro" className="text-text-disabled uppercase tracking-[0.2em] font-bold">TAG NAME</Typography>
                        <Typography variant="h3" className="font-serif font-semibold">{currentItem?.label}</Typography>
                        <div className="flex items-center gap-3 mt-1">
                          <Typography variant="body-sm" className="text-text-secondary font-medium">
                            {(currentItem as any)?.findings?.length} findings
                          </Typography>
                        </div>
                      </div>
                      <RelevanceBadge 
                        relevance={mapScoreToRelevance(parseFloat((currentItem as any)?.score || '0.95'))} 
                      />
                    </div>

                    <LowScoreWarningBanner score={(currentItem as any)?.score} type="tag" badgeType="relevance" />

                    <div className="grid grid-cols-1 gap-4">
                      <Typography variant="label-micro" className="text-text-disabled uppercase font-bold tracking-wider">Supporting Evidence</Typography>
                      {(currentItem as any)?.findings?.map((snippet: any, idx: number) => (
                        <EntityCard 
                          key={snippet.id || idx} 
                          title={snippet.type === 'verbatim' ? `"${snippet.text}"` : snippet.text}
                          titleClassName={['verbatim', 'behavioural'].includes(snippet.type) ? "text-base font-bold leading-relaxed text-slate-800" : "font-bold"}
                          onClick={() => {
                            setActiveType('evidence_item');
                            setActiveItemLabel(snippet.id);
                            setActiveSessionId(null);
                          }}
                          statusBadge={
                            <div className="flex items-center gap-2">
                              <StatusBadge 
                                {...getEvidenceBadgeProps(snippet.type, snippet.status, 'session')}
                                showIcon={false}
                              />
                              <StatusBadge 
                                status={snippet.isUserGenerated ? 'user' : 'ai'} 
                                showIcon={false}
                              />
                            </div>
                          }
                          metadata={[
                            { 
                              label: "SOURCE", 
                              value: (
                                <button 
                                  onClick={(e) => handleSourceClick(snippet.sessionId, e)}
                                  className="hover:underline cursor-pointer text-left focus:outline-none"
                                >
                                  {snippet.sourceSession} • {snippet.sourceTimestamp || snippet.timestamp || ''}
                                </button>
                              )
                            },
                            { 
                              label: "FRAMEWORK", 
                              value: snippet.framework || 'DSM-5'
                            }
                          ]}
                          rightAction={
                            <Button 
                              variant="outline" 
                              size="sm" 
                              className="text-[#06302c] border-[#06302c] hover:bg-[#06302c]/5 whitespace-nowrap h-8"
                            >
                              <ExternalLink size={12} className="mr-1.5" /> Jump to Spot
                            </Button>
                          }
                          summary={null}
                        />
                      ))}
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Common detail header for all types */}
                    <div className="flex justify-between items-end border-b border-divider pb-6">
                        <div className="space-y-1">
                            <Typography variant="label-micro" className="text-text-disabled uppercase font-bold tracking-wider">
                                {isCriteria ? "Finding Name" : 
                                 isAssessment ? "Assessment Type" : 
                                 isDocument ? "Document Type" : 
                                 isNextStep ? "Clinical Plan Item" : 
                                 isEvidenceItem ? (groupBy === 'item' ? `${((currentItem as any).type || 'Extract').charAt(0).toUpperCase() + ((currentItem as any).type || 'Extract').slice(1)} - Generated by ${(currentItem as any).isUserGenerated ? 'User' : 'AI'}` : "Extract Type") :
                                 `${currentItem?.type} type`}
                            </Typography>
                            <Typography variant="h3" className="font-serif font-semibold">
                                {isEvidenceItem 
                                    ? ((currentItem as any).type === 'verbatim' ? `"${(currentItem as any).text}"` : (currentItem as any).text)
                                    : (currentItem?.label || activeItemLabel)}
                            </Typography>
                            <div className="flex items-center gap-3 mt-1">
                                <Typography variant="body-sm" className="text-text-secondary font-medium">
                                    <span className="lowercase">idx-{currentItem?.id || '29491'}</span> • {isEvidenceItem ? (currentItem as any).timestamp : "Apr 21, 2024"}
                                </Typography>
                            </div>
                        </div>
                        {isCriteria && currentItem && (
                            <ConfidenceBadge 
                                confidence={mapScoreToConfidence(parseFloat(currentItem.score || '0'))} 
                            />
                        )}
                        {isNextStep && currentItem && (
                            <ImpactBadge 
                                impact={mapScoreToImpact(parseFloat(currentItem.score || '0'))} 
                            />
                        )}
                        {(isEvidenceItem || isAssessment || isDocument) && currentItem && (
                            <RelevanceBadge 
                                relevance={mapScoreToRelevance(parseFloat((currentItem as any).score || '0.9'))} 
                            />
                        )}
                    </div>

                    <LowScoreWarningBanner 
                      score={currentItem?.score} 
                      type={activeType} 
                      badgeType={isCriteria ? 'confidence' : (isNextStep ? 'impact' : 'relevance')} 
                    />

                    {currentItem?.hasConflict && !isAllRequiredReviewed && (
                       <div className="p-4 bg-[#fef2f2] border border-[#fecaca] rounded-lg flex items-start gap-4 shadow-sm">
                           <AlertTriangle size={20} className="shrink-0 text-[#ef4444] mt-0.5" />
                           <div className="space-y-2">
                               <Typography variant="body" className="font-bold text-[#991b1b]">Unresolved Conflict Identified</Typography>
                               <Typography variant="body-sm" className="text-[#991b1b]/90 leading-relaxed">
                                   {(() => {
                                       const item = currentItem as any;
                                       // Only render if conflict actually exists and shouldn't be hidden by state
                                       if (!item.hasConflict) return null;
                                       
                                       const desc = item.conflictDescription || "This finding conflicts with other recorded evidence. Please review carefully before accepting.";
                                       const targetLabel = item.conflictTargetLabel;
                                       
                                       if (targetLabel && desc.includes(targetLabel)) {
                                           const parts = desc.split(targetLabel);
                                           return (
                                               <>
                                                   {parts[0]}
                                                   <button 
                                                       onClick={() => {
                                                           if (item.conflictTargetId && item.conflictTargetType) {
                                                               handleItemSelect(item.conflictTargetId, item.conflictTargetType);
                                                           }
                                                       }}
                                                       className="font-bold underline hover:text-red-700 transition-colors cursor-pointer"
                                                   >
                                                       {targetLabel}
                                                   </button>
                                                   {parts[1]}
                                               </>
                                           );
                                       }
                                       return desc;
                                   })()}
                               </Typography>
                               <div className="pt-1">
                                 <button className="text-xs font-bold text-[#991b1b] px-3 py-1.5 bg-white border border-[#fca5a5] rounded-md hover:bg-[#fef2f2] transition-colors">
                                   Flag for Clinical Oversight
                                 </button>
                               </div>
                           </div>
                       </div>
                    )}

                    {isEvidenceItem ? (
                      <div className="space-y-6">
                        <EntityCard 
                          title=""
                          titleClassName="hidden"
                          onMouseEnter={() => flags.FEATURE_UX_EVIDENCE_TRACEABILITY_ENHANCEMENT && setIsTraceabilityHovered((currentItem as any).id)}
                          onMouseLeave={() => setIsTraceabilityHovered(null)}
                          statusBadge={
                            /* Status badge hidden at item level per Turn 4 */
                            null
                          }
                          metadata={[
                            { 
                              label: "SOURCE", 
                              value: (
                                <button 
                                  onClick={(e) => handleSourceClick((currentItem as any).sessionId, e)}
                                  className="hover:underline cursor-pointer text-left focus:outline-none"
                                >
                                  {(currentItem as any).sourceSession} • {(currentItem as any).timestamp}
                                </button>
                              )
                            },
                            { 
                              label: "FRAMEWORK", 
                              value: (currentItem as any).framework || 'DSM-5'
                            },
                            {
                              label: "TAGS",
                              value: (
                                <div className="flex flex-wrap gap-1">
                                  {(Array.isArray((currentItem as any).tags) ? (currentItem as any).tags : ((currentItem as any).tag || '').split(',').map((t: string) => t.trim()).filter(Boolean)).map((tag: string) => (
                                    <Badge 
                                      key={tag} 
                                      variant="soft" 
                                      className="px-2 py-0.5 text-xs text-slate-500 font-mono cursor-pointer hover:bg-slate-200"
                                      onClick={(e: React.MouseEvent) => handleTagClick(tag, e)}
                                    >
                                      {tag}
                                    </Badge>
                                  ))}
                                </div>
                              )
                            }
                          ]}
                          rightAction={
                            <Button 
                              variant="outline" 
                              size="sm" 
                              className="text-[#06302c] border-[#06302c] hover:bg-[#06302c]/5 whitespace-nowrap h-8"
                            >
                              <ExternalLink size={12} className="mr-1.5" /> Jump to Spot
                            </Button>
                          }
                          summary={null}
                        >
                           {(currentItem as any).notes && (
                              <div className="mt-0 pt-0 space-y-2">
                                <Typography variant="label-micro" className="text-text-secondary uppercase font-bold tracking-wider">Clinical Notes</Typography>
                                <Typography variant="body" className="text-slate-800 leading-relaxed max-w-[800px]">
                                    {(currentItem as any).notes}
                                </Typography>
                              </div>
                           )}
                           {isTraceabilityHovered === (currentItem as any).id && flags.FEATURE_UX_EVIDENCE_TRACEABILITY_ENHANCEMENT && (
                              <motion.div 
                                  initial={{ opacity: 0, height: 0 }}
                                  animate={{ opacity: 1, height: 'auto' }}
                                  className="mt-4 p-4 bg-slate-900 text-white rounded-lg text-sm border-l-4 border-primary"
                              >
                                  <div className="flex items-center gap-2 mb-2 text-slate-400 text-[10px] font-bold uppercase tracking-widest">
                                      <BookOpen size={10} /> Raw Source Extract
                                  </div>
                                  <div className="italic leading-relaxed">
                                      "...the context surrounding this observation indicates {(currentItem as any).text.toLowerCase()}. This was recorded during {(currentItem as any).sourceSession} at {(currentItem as any).timestamp}..."
                                  </div>
                              </motion.div>
                           )}
                        </EntityCard>
                        {flags.FEATURE_INTELLIGENCE_INSIGHTS && (
                          <EvidenceInsightsCard 
                            item={currentItem} 
                            allSnippets={allEvidenceSnippets} 
                            sessions={localSessions}
                            type="evidence_item"
                            onNavigateToSource={(src) => handleSourceClick(src)}
                          />
                        )}
                      </div>
                    ) : isAssessment ? (() => {
                        const assessmentDetail = (clientData?.assessments || MOCK_ASSESSMENTS).find((a: any) => 
                          activeItemLabel?.toLowerCase().includes(a.title.split(' ')[0].toLowerCase())
                        ) || MOCK_ASSESSMENTS[0];
                        return (
                            <div className="space-y-6">
                                <EntityCard
                                    title={assessmentDetail.title}
                                    summary={assessmentDetail.description}
                                    hoverable={false}
                                    rightAction={
                                      <Button 
                                        variant="outline" 
                                        size="sm" 
                                        className="text-[#06302c] border-[#06302c] hover:bg-[#06302c]/5 whitespace-nowrap h-8"
                                        onClick={() => {}}
                                      >
                                        View Workspace
                                      </Button>
                                    }
                                    metadata={[
                                        ...(assessmentDetail.overallImpression ? [{
                                            label: "OVERALL IMPRESSION",
                                            value: assessmentDetail.overallImpression
                                        }] : []),
                                        ...(assessmentDetail.score ? [{
                                            label: "RELEVANCE SCORE",
                                            value: `${assessmentDetail.score}${assessmentDetail.descriptor ? ` - ${assessmentDetail.descriptor}` : ''}`
                                        }] : []),
                                        ...(assessmentDetail.percentile ? [{
                                            label: "PERCENTILE",
                                            value: assessmentDetail.percentile
                                        }] : []),
                                        ...(assessmentDetail.descriptor ? [{
                                            label: "DESCRIPTOR",
                                            value: assessmentDetail.descriptor
                                        }] : [])
                                    ]}
                                />
                                {flags.FEATURE_INTELLIGENCE_INSIGHTS && (
                                   <EvidenceInsightsCard 
                                      item={{ 
                                        ...assessmentDetail, 
                                        label: assessmentDetail.title, 
                                        tags: (currentItem as any)?.tags || [] 
                                      }} 
                                      allSnippets={allEvidenceFindingsPool} 
                                      sessions={localSessions}
                                      type="assessment"
                                      assessments={clientData?.assessments || MOCK_ASSESSMENTS}
                                      onNavigateToSource={(src) => handleSourceClick(src)}
                                  />
                                )}
                                <div className="space-y-4">
                                  <Typography variant="label-micro" className="text-text-disabled uppercase font-bold tracking-wider">
                                    Supporting Evidence
                                  </Typography>
                                  <div className="space-y-4">
                                    {(currentItem as any)?.findings?.filter((f: any) => f.included !== false).map((finding: any) => (
                                      <EntityCard
                                          key={finding.id}
                                          title={finding.text}
                                          titleClassName="text-base font-semibold text-slate-800 leading-snug"
                                          onClick={() => {
                                            setActiveType('evidence_item');
                                            setActiveItemLabel(finding.id);
                                            setActiveSessionId(null);
                                          }}
                                          statusBadge={
                                            <div className="flex items-center gap-2">
                                              <StatusBadge 
                                                {...getEvidenceBadgeProps(finding.type, finding.status, 'assessment')}
                                                showIcon={false}
                                              />
                                              <StatusBadge 
                                                status={finding.isUserGenerated ? 'user' : 'ai'} 
                                                showIcon={false}
                                              />
                                            </div>
                                          }
                                          metadata={[
                                            { 
                                              label: "SOURCE", 
                                              value: (
                                                <button 
                                                  onClick={(e) => handleSourceClick(finding.sessionId, e)}
                                                  className="hover:underline cursor-pointer text-left focus:outline-none"
                                                >
                                                  {finding.sourceSession || currentItem?.label} • {finding.timestamp}
                                                </button>
                                              )
                                            },
                                            ...(finding.tags?.length || finding.tag ? [{ label: "TAGS", value: (
                                              <div className="flex flex-wrap gap-1">
                                                {(Array.isArray(finding.tags) ? finding.tags : (finding.tag || '').split(',').map((t: string) => t.trim()).filter(Boolean)).map((tag: string) => (
                                                  <Badge 
                                                    key={tag} 
                                                    variant="soft" 
                                                    className="px-2 py-0.5 text-xs text-slate-500 font-mono cursor-pointer hover:bg-slate-200"
                                                    onClick={(e: React.MouseEvent) => handleTagClick(tag, e)}
                                                  >
                                                    {tag}
                                                  </Badge>
                                                ))}
                                              </div>
                                            )}] : []),
                                            ...(finding.framework ? [{ label: "FRAMEWORK", value: finding.framework }] : [])
                                          ]}
                                          rightAction={
                                            <Button
                                              variant="outline"
                                              size="sm"
                                              className="text-[#06302c] border-[#06302c] hover:bg-[#06302c]/5 whitespace-nowrap h-8"
                                              onClick={() => {}}
                                            >
                                              <ExternalLink size={12} className="mr-1.5" /> Jump to Spot
                                            </Button>
                                          }
                                          hoverable={true}
                                        />
                                      ))}
                                    </div>
                                </div>
                            </div>
                        );
                    })() : isDocument ? (
                      <div className="space-y-6">
                        {flags.FEATURE_INTELLIGENCE_INSIGHTS && (
                          <EvidenceInsightsCard 
                            item={currentItem} 
                            allSnippets={allEvidenceFindingsPool} 
                            sessions={localSessions}
                            type="document"
                            onNavigateToSource={(src) => handleSourceClick(src)}
                          />
                        )}
                        <Typography variant="label-micro" className="text-text-disabled uppercase font-bold tracking-wider">
                          Supporting Evidence
                        </Typography>
                        <div className="space-y-4">
                          {(currentItem as any)?.findings?.filter((f: any) => f.included !== false).map((finding: any) => (
                            <EntityCard
                                key={finding.id}
                                title={finding.text}
                                titleClassName="text-base font-semibold text-slate-800 leading-snug"
                                onClick={() => {
                                  setActiveType('evidence_item');
                                  setActiveItemLabel(finding.id);
                                  setActiveSessionId(null);
                                }}
                                statusBadge={
                                  <div className="flex items-center gap-2">
                                    <StatusBadge 
                                      {...getEvidenceBadgeProps(finding.type, finding.status, 'document')}
                                      showIcon={false}
                                    />
                                    <StatusBadge 
                                      status={finding.isUserGenerated ? 'user' : 'ai'} 
                                      showIcon={false}
                                    />
                                  </div>
                                }
                                metadata={[
                                  { 
                                    label: "SOURCE", 
                                    value: (
                                      <button 
                                        onClick={(e) => handleSourceClick(finding.sessionId, e)}
                                        className="hover:underline cursor-pointer text-left focus:outline-none"
                                      >
                                        {finding.sourceSession || currentItem?.label} • {finding.timestamp}
                                      </button>
                                    )
                                  },
                                  ...(finding.tags?.length || finding.tag ? [{ label: "TAGS", value: (
                                    <div className="flex flex-wrap gap-1">
                                      {(Array.isArray(finding.tags) ? finding.tags : (finding.tag || '').split(',').map((t: string) => t.trim()).filter(Boolean)).map((tag: string) => (
                                        <Badge 
                                          key={tag} 
                                          variant="soft" 
                                          className="px-2 py-0.5 text-xs text-slate-500 font-mono cursor-pointer hover:bg-slate-200"
                                          onClick={(e: React.MouseEvent) => handleTagClick(tag, e)}
                                        >
                                          {tag}
                                        </Badge>
                                      ))}
                                    </div>
                                  )}] : []),
                                  ...(finding.framework ? [{ label: "FRAMEWORK", value: finding.framework }] : [])
                                ]}
                                rightAction={
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    className="text-[#06302c] border-[#06302c] hover:bg-[#06302c]/5 whitespace-nowrap h-8"
                                    onClick={() => {}}
                                  >
                                    <ExternalLink size={12} className="mr-1.5" /> Jump to Spot
                                  </Button>
                                }
                                hoverable={true}
                              />
                            ))}
                          </div>
                      </div>
                    ) : (
                    <Card className="p-8 space-y-8 bg-white">
                        {isNextStep ? (
                            <div className="space-y-6">
                                <DataPoint 
                                    label="SUGGESTED CLINICAL FOCUS" 
                                    value={(currentItem as any)?.suggestedClinicalFocus || "Standard Evaluation"} 
                                />
                                <DataPoint 
                                    label="EXPECTED IMPACT" 
                                    value={(currentItem as any)?.impact || "High information gain"} 
                                />
                                <DataPoint 
                                    label="RATIONALE" 
                                    value={(currentItem as any)?.rationale || "Resolves ambiguity for this specific topic."} 
                                />
                            </div>
                        ) : isCriteria ? (
                            <div className="space-y-10">
                                <DataPoint 
                                    label="SUGGESTED STATUS" 
                                    value={currentItem?.status || "Supported"} 
                                />

                                <div className="space-y-4">
                                    <Typography variant="label-micro" className="text-text-disabled uppercase font-bold tracking-wider">
                                        Supporting Evidence
                                    </Typography>
                                    <div className="space-y-4">
                                        {(currentItem as any)?.findings?.filter((f: any) => f.included !== false).map((finding: any) => (
                                            <EntityCard
                                                key={finding.id}
                                                title={finding.text}
                                                titleClassName="text-base font-semibold text-slate-800 leading-snug"
                                                onClick={() => {
                                                  setActiveType('evidence_item');
                                                  setActiveItemLabel(finding.id);
                                                  setActiveSessionId(null);
                                                }}
                                                statusBadge={
                                                  <div className="flex items-center gap-2">
                                                    <StatusBadge 
                                                      {...getEvidenceBadgeProps(finding.type, finding.status)}
                                                      showIcon={false}
                                                    />
                                                    <StatusBadge 
                                                      status={finding.isUserGenerated ? 'user' : 'ai'} 
                                                      showIcon={false}
                                                    />
                                                  </div>
                                                }
                                                metadata={[
                                                    { 
                                                      label: "SOURCE", 
                                                      value: (
                                                        <button 
                                                          onClick={(e) => handleSourceClick(finding.sessionId, e)}
                                                          className="hover:underline cursor-pointer text-left focus:outline-none"
                                                        >
                                                          {finding.sourceSession || currentItem?.label} • {finding.timestamp}
                                                        </button>
                                                      )
                                                    },
                                                    ...(finding.tags?.length || finding.tag ? [{ label: "TAGS", value: (
                                                        <div className="flex flex-wrap gap-1">
                                                            {(Array.isArray(finding.tags) ? finding.tags : (finding.tag || '').split(',').map((t: string) => t.trim()).filter(Boolean)).map((tag: string) => (
                                                                <Badge 
                                                                  key={tag} 
                                                                  variant="soft" 
                                                                  className="px-2 py-0.5 text-xs text-slate-500 font-mono cursor-pointer hover:bg-slate-200"
                                                                  onClick={(e: React.MouseEvent) => handleTagClick(tag, e)}
                                                                >
                                                                    {tag}
                                                                </Badge>
                                                            ))}
                                                        </div>
                                                    )}] : []),
                                                    ...(finding.framework ? [{ label: "FRAMEWORK", value: finding.framework }] : [])
                                                ]}
                                                rightAction={
                                                  <Button
                                                    variant="outline"
                                                    size="sm"
                                                    className="text-[#06302c] border-[#06302c] hover:bg-[#06302c]/5 whitespace-nowrap h-8"
                                                    onClick={() => {}}
                                                  >
                                                    <ExternalLink size={12} className="mr-1.5" /> Jump to Spot
                                                  </Button>
                                                }
                                                hoverable={true}
                                            />
                                        ))}
                                    </div>
                                </div>
                            </div>
                        ) : null}
                    </Card>
                    )}
                  </>
                )}

                {/* Inline Rationale Flow */}
                <AnimatePresence>
                    {activeAction && activeAction !== 'reject' && (
                        <motion.div 
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            className="bg-primary/5 border-2 border-primary/20 p-8 rounded-2xl space-y-6"
                        >
                            <div className="flex items-center gap-3">
                                <div className={cn(
                                    "p-2 rounded-full",
                                    activeAction === 'accept' ? 'bg-success/20 text-success' : 'bg-error/20 text-error'
                                )}>
                                    {activeAction === 'accept' ? <ThumbsUp size={20} /> : <ThumbsDown size={20} />}
                                </div>
                                <Typography variant="h3">Reason for {activeAction.charAt(0).toUpperCase() + activeAction.slice(1)}</Typography>
                            </div>
                            
                            <div className="space-y-4">
                                <textarea 
                                    ref={rationaleRef}
                                    value={rationale}
                                    onChange={(e) => setRationale(e.target.value)}
                                    placeholder="Provide justification for this mapping decision..."
                                    className="w-full bg-white border border-divider rounded-xl p-4 min-h-[120px] focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                                />
                                <div className="flex justify-end gap-3">
                                    <Button variant="ghost" onClick={() => setActiveAction(null)}>Cancel</Button>
                                    <Button variant="brand" onClick={commitAction} disabled={!rationale.trim()}>
                                        Commit {activeAction}
                                    </Button>
                                </div>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </motion.div>
        </AnimatePresence>
      </div>

      {/* Footer Actions */}
      <div className="p-8 border-t border-divider bg-gray-50/50 flex flex-col gap-6 shrink-0">
        <div className="w-full flex flex-wrap gap-4">
          {(!activeItemLabel && !activeSessionId) ? (
            <div className="w-full p-4 text-center bg-gray-100/50 rounded-xl border border-divider">
               <Typography variant="body-sm" className="text-text-disabled font-bold italic">Select an item from the review queue to begin assessment</Typography>
            </div>
          ) : (activeId && derivedAcceptedItems.includes(activeId)) ? (
              <div className="w-full bg-success-light/30 border border-success/10 p-4 rounded-xl flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                      <CheckCircle2 className="text-success" size={20} />
                      <Typography variant="body-sm" className="text-success-dark font-bold">
                          {activeType === 'session' ? 'Session accepted successfully.' : 'Mapping accepted successfully.'}
                      </Typography>
                  </div>
                  <Button variant="ghost" size="xs" onClick={handleUndoAccept} className="text-success-dark hover:bg-success/10 border border-success/20">Undo Accept</Button>
              </div>
          ) : (activeId && rejectedItems[activeId]) ? (
              <div className="w-full bg-error-light/30 border border-error/10 p-4 rounded-xl flex items-start justify-between gap-3">
                  <div className="space-y-2">
                      <div className="flex items-center gap-3">
                          <XCircle className="text-error" size={20} />
                          <Typography variant="body-sm" className="text-error-dark font-bold">{activeType === 'session' ? 'Session rejected' : 'Evidence rejected'}</Typography>
                      </div>
                      <Typography variant="body-sm" className="text-error-dark/80 pl-8">Reason: {rejectedItems[activeId]}</Typography>
                  </div>
                  <Button variant="ghost" size="xs" onClick={handleUndoReject} className="text-error-dark hover:bg-error/10 border border-error/20">Undo Reject</Button>
              </div>
          ) : (activeId && deferredItems.includes(activeId)) ? (
              <div className="w-full bg-orange-50 border border-orange-500/10 p-4 rounded-xl flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                      <Clock className="text-orange-600" size={20} />
                      <Typography variant="body-sm" className="text-orange-700 font-bold">{activeType === 'session' ? 'Session deferred' : 'Evidence deferred'}</Typography>
                  </div>
                  <Button variant="ghost" size="xs" onClick={() => handleRestore(activeId)} className="text-orange-700 hover:bg-orange-100 border border-orange-200">Undo Defer</Button>
              </div>
          ) : activeAction === 'reject' ? (
              <div className="w-full flex justify-between items-center gap-4">
                  <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-4">
                      {(activeType === 'session' ? [
                          "Insufficient data",
                          "Unreliable transcript",
                          "Duplicate session"
                      ] : [
                          "Wrong criterion",
                          "Not diagnostic evidence",
                          "Too weak"
                      ]).map(reason => (
                          <Button
                              key={reason}
                              variant="outline"
                              onClick={() => {
                                  if (activeId) {
                                      setRejectedItems({ ...rejectedItems, [activeId]: reason });
                                      autoAdvance();
                                      setActiveAction(null);
                                  }
                              }}
                              className="py-6 whitespace-normal h-auto text-center font-bold border-error/30 text-error-dark hover:bg-error-light/10 hover:border-error w-full"
                          >
                              {reason}
                          </Button>
                      ))}
                  </div>
                  <Button 
                      variant="ghost" 
                      className="flex-shrink-0 h-full py-6 text-text-secondary hover:bg-gray-100/50 hover:text-text-primary px-6 border border-transparent font-bold"
                      onClick={() => setActiveAction(null)}
                  >
                      <XCircle size={20} className="mr-2 text-error/60" /> Cancel
                  </Button>
              </div>
          ) : (
              <EvidenceWorkspaceCTAs 
                  type={activeType}
                  disabled={activeAction !== null}
                  onAccept={() => handleActionClick('accept')}
                  onReject={() => handleActionClick('reject')}
                  onModify={() => handleActionClick('modify')}
                  onDefer={() => handleActionClick('defer')}
                  onSkip={() => setIsSkipOpen(true)}
              />
          )}
        </div>
      </div>
    </div>
  );

  const workspaceContainer = (
    <WorkspaceContainer
      sidebarWidth={isSidebarCollapsed ? 64 : 320}
      sidebarContent={sidebarContent}
      mainContent={mainContent}
      height={isFullScreen ? "100%" : "800px"}
    />
  );

  const progressBanner = (
    <ProgressBanner
      title="Evidence Review"
      subtitle="Review all extracted evidence to unlock the report analysis"
      current={currentRequiredProgress}
      total={totalRequiredItems}
      progressLabel="Items Reviewed"
      actionLabel="See analysis"
      actionIcon={ArrowRight}
      onAction={() => {
        if (flags.FEATURE_CONFLICT_RESOLUTION_GATE && conflicts.length > 0 && !hasSkippedConflicts) {
          setIsConflictModalOpen(true);
        } else {
          setIsAnalysisModalOpen(true);
        }
      }}
      isActionActive={isAllRequiredReviewed}
      className="mb-6 mx-0"
    />
  );

  const analysisModal = (
    <Modal
      isOpen={isAnalysisModalOpen}
      onClose={() => setIsAnalysisModalOpen(false)}
      title="Clinical Analysis"
      width={720}
    >
      <div className="space-y-6">
        <Typography variant="body" className="text-text-secondary">
          Review the generated analysis before unlocking the final report.
        </Typography>

        <div className="max-h-[50vh] overflow-y-auto pr-2">
          <Card className="divide-y divide-divider p-0 overflow-hidden border-none shadow-none">
              {[
                  { id: "step-summary", stepNum: 1, title: "Initial Evidence Summary", sub: "Core observations from sessions and collateral", items: ["Assessment Data", "Session Insights", "Document Collateral"] },
                  { id: "step-patterns", stepNum: 2, title: "Symptom Patterns", sub: "Whole Mind Snapshot & Observed Themes", items: ["Symptom Clusters", "Functional Impact"] },
                  { id: "step-impression", stepNum: 3, title: "Working Impression", sub: "Provisional status based on combined signals", items: ["Working Impression (Likely Social Anxiety)", "Differential Considerations"] },
                  { id: "step-roadmap", stepNum: 4, title: "Clarity Roadmap", sub: "Next steps to resolve uncertainty", items: ["Suggested Diagnostic Actions", "Information Gaps"] },
              ].map(step => (
                  <div key={step.id} className="p-4 sm:p-6 flex gap-4 sm:gap-6 hover:bg-gray-50/50 transition-colors">
                      <div className="w-8 h-8 rounded-full border-2 border-divider flex items-center justify-center font-bold text-text-disabled shrink-0 bg-white">
                          {step.stepNum}
                      </div>
                      <div className="flex-1 space-y-4">
                          <div className="space-y-1">
                              <Typography variant="h3">{step.title}</Typography>
                              <Typography variant="body-sm" className="text-text-secondary">{step.sub}</Typography>
                          </div>
                          <div className="flex flex-col gap-2">
                              {step.items.map(item => (
                                  <div key={item} className="flex items-center justify-between p-3 bg-white border border-divider rounded-lg group cursor-pointer hover:border-primary/30 transition-all">
                                      <Typography variant="body" className="font-medium text-sm text-text-primary leading-tight">{item}</Typography>
                                      <ChevronDown size={14} className="text-text-disabled group-hover:text-primary transition-colors" />
                                  </div>
                              ))}
                          </div>
                      </div>
                  </div>
              ))}
          </Card>
        </div>

        <div className="flex justify-end gap-3 pt-6 border-t border-divider">
          <Button variant="secondary" onClick={() => setIsAnalysisModalOpen(false)}>
             Back to Evidence
          </Button>
          <Button variant="brand" onClick={() => {
             setIsAnalysisModalOpen(false);
             if (onUnlockReport) onUnlockReport();
          }}>
             Accept & Unlock Report
          </Button>
        </div>
      </div>
    </Modal>
  );

  if (isFullScreen) {
    return (
      <AssessmentGate onNavigateToAssessments={onNavigateToAssessments || (() => {})}>
        <div className="fixed inset-0 z-50 bg-workspace-bg flex flex-col items-center">
           <div className="w-full bg-white border-b border-divider shrink-0 flex justify-center">
              <div className="w-full max-w-[1400px] flex justify-between items-center p-4">
                <Typography variant="h2" className="font-sans">Evidence Workspace</Typography>
                <Button variant="ghost" onClick={() => setIsFullScreen(false)}>
                   <Minimize2 size={18} className="mr-2" /> Exit Focus Mode
                </Button>
              </div>
           </div>
           <div className="flex-1 w-full flex flex-col max-w-[1400px] px-4 md:px-8 py-6 overflow-hidden">
              {progressBanner}
              {workspaceContainer}
           </div>
        </div>
        {analysisModal}
      </AssessmentGate>
    );
  }

  return (
    <AssessmentGate onNavigateToAssessments={onNavigateToAssessments || (() => {})}>
      <WorkspaceLayout
        title="Evidence Workspace"
        subtitle="Review extracted evidence, assess diagnostic criteria, and identify next steps"
        headerActions={
          <Button variant="secondary" onClick={() => setIsFullScreen(true)}>
             <Maximize2 size={18} className="mr-2" /> Focus Mode
          </Button>
        }
        subHeaderContent={progressBanner}
        sidebarWidth={isSidebarCollapsed ? 64 : 320}
        sidebarContent={sidebarContent}
        mainContent={mainContent}
        height="800px"
      />
      {analysisModal}
      <ConflictResolutionModal 
        isOpen={isConflictModalOpen} 
        conflicts={conflicts} 
        onResolve={() => setIsConflictModalOpen(false)}
        onSkip={() => {
          setHasSkippedConflicts(true);
          setIsConflictModalOpen(false);
          setIsAnalysisModalOpen(true);
        }}
      />
    </AssessmentGate>
  );
}

function Step({ label, num, active }: { label: string, num: number, active: boolean }) {
    return (
        <div className="flex items-center gap-3">
            <div className={cn(
                "w-7 h-7 rounded-full flex items-center justify-center text-xs font-black transition-colors",
                active ? "bg-primary text-white scale-110" : "bg-gray-100 text-text-disabled"
            )}>
                {num}
            </div>
            <Typography variant="body-sm" className={cn("font-bold", active ? "text-primary" : "text-text-disabled")}>
                {label}
            </Typography>
        </div>
    );
}

interface ReviewCategoryProps {
  title: string;
  items: any[];
  activeType: string;
  activeItemLabel: string | null;
  deferredItems: string[];
  acceptedItems: string[];
  partiallyAcceptedItems?: string[];
  rejectedItems: Record<string, string>;
  onSelect: (id: string, type: string) => void;
  children?: React.ReactNode;
}

function ReviewCategory({
  title,
  items,
  activeType,
  activeItemLabel,
  deferredItems,
  acceptedItems,
  partiallyAcceptedItems = [],
  rejectedItems,
  onSelect,
  children
}: ReviewCategoryProps) {
  if (items.length === 0) return null;
  return (
    <CollapsibleSection title={title}>
      <div className="space-y-px">
        {items.map((item) => {
          const id = item.id || item.label;
          const isActive = activeType === item.type && activeItemLabel === id;
            
          return (
            <ReviewItem 
              key={id}
              label={item.label} 
              score={item.score} 
              type={item.type}
              active={isActive} 
              deferred={deferredItems.includes(id)} 
              accepted={acceptedItems.includes(id)}
              partiallyAccepted={partiallyAcceptedItems.includes(id)}
              rejected={!!rejectedItems[id]}
              hasConflict={item.hasConflict}
              isUserGenerated={item.isUserGenerated}
              onClick={() => onSelect(id, item.type)} 
            />
          );
        })}
        {children}
      </div>
    </CollapsibleSection>
  );
}

