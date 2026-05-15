/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { CheckCircle2, AlertCircle, XCircle } from "lucide-react";
import { Badge } from "../ui/Badge";
import { cn } from "../../lib/utils";

export type RelevanceLevel = 'high' | 'medium' | 'low';

interface RelevanceBadgeProps {
  relevance: RelevanceLevel;
  className?: string;
  showIcon?: boolean;
}

export function RelevanceBadge({ relevance, className, showIcon = true }: RelevanceBadgeProps) {
  const configs = {
    high: {
      variant: "balance" as const,
      icon: CheckCircle2,
      label: "High relevance"
    },
    medium: {
      variant: "mood" as const,
      icon: AlertCircle,
      label: "Mid relevance"
    },
    low: {
      variant: "reflection" as const,
      icon: XCircle,
      label: "Low relevance"
    }
  };

  const { variant, icon: Icon, label } = configs[relevance];

  return (
    <Badge 
      variant={variant} 
      className={cn("gap-1.5 px-3 h-6", className)}
    >
      {showIcon && <Icon size={14} className="shrink-0" />}
      <span className="font-semibold tracking-tight">{label}</span>
    </Badge>
  );
}

export function mapScoreToRelevance(score: number): RelevanceLevel {
  if (score >= 0.75) return 'high';
  if (score >= 0.4) return 'medium';
  return 'low';
}
