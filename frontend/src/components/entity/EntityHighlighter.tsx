import React from 'react';
import { Entity } from '../../types';
import { cn } from '../../lib/utils';
import { useConstantsStore } from '../../store/constantsStore';

interface EntityHighlighterProps {
  text: string;
  entities: Entity[];
  onEntityClick: (entity: Entity) => void;
  selectedEntityId?: string;
}

export const EntityHighlighter: React.FC<EntityHighlighterProps> = ({ 
  text, 
  entities, 
  onEntityClick, 
  selectedEntityId 
}) => {
  const { entityColors } = useConstantsStore();
  if (!entities.length) return <span className="whitespace-pre-wrap">{text}</span>;

  // Find all unique boundaries
  const boundaries = new Set<number>();
  boundaries.add(0);
  boundaries.add(text.length);
  entities.forEach(e => {
    boundaries.add(e.startIndex);
    boundaries.add(e.endIndex);
  });

  const sortedBoundaries = Array.from(boundaries).sort((a, b) => a - b);
  const parts: React.ReactNode[] = [];

  for (let i = 0; i < sortedBoundaries.length - 1; i++) {
    const start = sortedBoundaries[i];
    const end = sortedBoundaries[i + 1];
    const segmentText = text.substring(start, end);

    // Find entities that cover this segment
    const coveringEntities = entities.filter(e => e.startIndex <= start && e.endIndex >= end);

    if (coveringEntities.length === 0) {
      parts.push(
        <span key={`seg-${start}`} className="text-text-secondary/60">
          {segmentText}
        </span>
      );
    } else {
      // If multiple, pick the "primary" one (e.g., the one that starts here or the longest one)
      // For visual simplicity, we'll highlight based on the first one in the list (or highest confidence)
      const primaryEntity = coveringEntities.sort((a, b) => b.confidence - a.confidence)[0];
      const isSelected = coveringEntities.some(e => e.id === selectedEntityId);
      const colorClasses = entityColors[primaryEntity.type] || 'text-blue-slate bg-blue-slate/10 border-blue-slate/20';

      parts.push(
        <button
          key={`seg-${start}`}
          onClick={() => onEntityClick(primaryEntity)}
          className={cn(
            "relative inline-flex items-center px-0.5 py-0 mx-[1px] border-b-2 transition-all duration-200 group",
            colorClasses,
            isSelected ? "bg-blue-slate/20 border-blue-slate scale-[1.01] z-10" : "border-transparent hover:bg-cool-steel"
          )}
          title={`${primaryEntity.type}: ${primaryEntity.icd10Code || 'No Code'}`}
        >
          <span className="font-medium">{segmentText}</span>
          {isSelected && (
            <span className="absolute -top-1 -right-1 flex h-1.5 w-1.5">
              <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-blue-slate"></span>
            </span>
          )}
        </button>
      );
    }
  }

  return (
    <div className="whitespace-pre-wrap leading-[2.2] font-sans text-[15px] tracking-tight">
      {parts}
    </div>
  );
};

