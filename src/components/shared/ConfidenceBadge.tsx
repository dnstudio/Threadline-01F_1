/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { CheckCircle2, AlertCircle, XCircle } from "lucide-react";
import { Badge } from "../ui/Badge";
import { cn } from "../../lib/utils";

// REGULATORY NOTE: This display standard is the test basis for Scenario S9-B (RISK-009). Do not change without updating the test protocol.

export type ConfidenceLevel = 'high' | 'medium' | 'low';
export type BadgeType = 'relevance' | 'confidence' | 'impact';

interface ConfidenceBadgeProps {
  confidence: ConfidenceLevel;
  className?: string;
  showIcon?: boolean;
  type?: BadgeType;
}

export function ConfidenceBadge({ 
  confidence, 
  className, 
  showIcon = true,
  type = 'confidence'
}: ConfidenceBadgeProps) {
  const getLabel = (level: ConfidenceLevel, type: BadgeType) => {
    const prefix = level === 'high' ? 'High' : level === 'medium' ? 'Mid' : 'Low';
    
    if (type === 'relevance') return `${prefix} Relevance`;
    if (type === 'impact') return `${prefix} Impact`;
    
    // Default to confidence
    return `${prefix} Confidence`;
  };

  const configs = {
    high: {
      variant: "balance" as const,
      icon: CheckCircle2,
    },
    medium: {
      variant: "mood" as const, 
      icon: AlertCircle,
    },
    low: {
      variant: "reflection" as const,
      icon: XCircle,
    }
  };

  const { variant, icon: Icon } = configs[confidence];
  const label = getLabel(confidence, type);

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

export function mapScoreToConfidence(score: number): ConfidenceLevel {
  if (score >= 0.75) return 'high';
  if (score >= 0.4) return 'medium';
  return 'low';
}
