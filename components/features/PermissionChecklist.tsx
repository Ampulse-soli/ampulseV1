"use client";

import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Check,
  Minus,
} from 'lucide-react';
import {
  PERMISSIONS_SCHEMA,
  countSectionPermissions,
  countGrantedInSection,
  getSectionPermissionIds,
  type PermissionSection,
  type PermissionDef,
} from '../../lib/permissions';

interface PermissionChecklistProps {
  value: string[];
  onChange: (permissions: string[]) => void;
  disabled?: boolean;
}

export default function PermissionChecklist({ value, onChange, disabled = false }: PermissionChecklistProps) {
  const granted = new Set(value);
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set());

  const toggleSection = (sectionId: string) => {
    setExpandedSections(prev => {
      const next = new Set(prev);
      if (next.has(sectionId)) {
        next.delete(sectionId);
      } else {
        next.add(sectionId);
      }
      return next;
    });
  };

  const togglePermission = (permId: string) => {
    if (disabled) return;
    const next = new Set(granted);
    if (next.has(permId)) {
      next.delete(permId);
    } else {
      next.add(permId);
    }
    onChange(Array.from(next));
  };

  const toggleAllSection = (section: PermissionSection) => {
    if (disabled) return;
    const sectionIds = getSectionPermissionIds(section);
    const allGranted = sectionIds.every(id => granted.has(id));
    const next = new Set(granted);
    if (allGranted) {
      sectionIds.forEach(id => next.delete(id));
    } else {
      sectionIds.forEach(id => next.add(id));
    }
    onChange(Array.from(next));
  };

  const renderCheckbox = (permId: string, label: string, indent: number = 0) => {
    const isChecked = granted.has(permId);
    return (
      <label
        key={permId}
        className={`flex items-center gap-3 py-2 px-4 cursor-pointer hover:bg-gray-50 transition-colors ${
          disabled ? 'opacity-50 cursor-not-allowed' : ''
        }`}
        style={{ paddingLeft: `${16 + indent * 24}px` }}
      >
        <div
          className={`w-5 h-5 rounded flex items-center justify-center flex-shrink-0 border transition-colors ${
            isChecked
              ? 'bg-blue-600 border-blue-600'
              : 'border-gray-300 bg-white'
          }`}
          onClick={(e) => { e.preventDefault(); togglePermission(permId); }}
        >
          {isChecked && <Check className="w-3.5 h-3.5 text-white" />}
        </div>
        <span className={`text-sm ${indent > 0 ? 'text-gray-600' : 'text-gray-800'}`}>
          {label}
        </span>
      </label>
    );
  };

  const renderPermission = (perm: PermissionDef, indent: number = 0) => {
    if (!perm.children || perm.children.length === 0) {
      return renderCheckbox(perm.id, perm.label, indent);
    }

    // Permission with children — render parent + indented children
    return (
      <div key={perm.id}>
        {renderCheckbox(perm.id, perm.label, indent)}
        {perm.children.map(child => renderCheckbox(child.id, child.label, indent + 1))}
      </div>
    );
  };

  const renderSection = (section: PermissionSection) => {
    const isExpanded = expandedSections.has(section.id);
    const total = countSectionPermissions(section);
    const grantedCount = countGrantedInSection(section, granted);
    const allChecked = grantedCount === total;
    const someChecked = grantedCount > 0 && !allChecked;

    return (
      <div key={section.id} className="border-b border-gray-200 last:border-b-0">
        {/* Section Header */}
        <div
          className={`flex items-center justify-between px-4 py-3 cursor-pointer hover:bg-gray-50 transition-colors select-none ${
            isExpanded ? 'bg-gray-50' : ''
          }`}
          onClick={() => toggleSection(section.id)}
        >
          <div className="flex items-center gap-3">
            {/* Section toggle checkbox */}
            <div
              className={`w-5 h-5 rounded flex items-center justify-center flex-shrink-0 border transition-colors ${
                allChecked
                  ? 'bg-blue-600 border-blue-600'
                  : someChecked
                    ? 'bg-blue-100 border-blue-400'
                    : 'border-gray-300 bg-white'
              }`}
              onClick={(e) => {
                e.stopPropagation();
                toggleAllSection(section);
              }}
            >
              {allChecked && <Check className="w-3.5 h-3.5 text-white" />}
              {someChecked && <Minus className="w-3 h-3 text-blue-600" />}
            </div>

            <div>
              <span className="font-medium text-gray-900 text-sm">{section.label}</span>
              {section.description && (
                <p className="text-xs text-gray-500 mt-0.5">{section.description}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
              grantedCount === 0
                ? 'text-gray-400 bg-gray-100'
                : allChecked
                  ? 'text-green-700 bg-green-100'
                  : 'text-blue-700 bg-blue-100'
            }`}>
              {grantedCount}/{total}
            </span>
            {isExpanded ? (
              <ChevronDown className="w-4 h-4 text-gray-400" />
            ) : (
              <ChevronRight className="w-4 h-4 text-gray-400" />
            )}
          </div>
        </div>

        {/* Section Content */}
        {isExpanded && (
          <div className="border-t border-gray-100 bg-white">
            {section.permissions.map(perm => renderPermission(perm, 0))}
          </div>
        )}
      </div>
    );
  };

  // Count totals
  const totalPerms = PERMISSIONS_SCHEMA.reduce((sum, s) => sum + countSectionPermissions(s), 0);
  const totalGranted = PERMISSIONS_SCHEMA.reduce((sum, s) => sum + countGrantedInSection(s, granted), 0);

  return (
    <div>
      {/* Header with global count */}
      <div className="flex items-center justify-between mb-2">
        <div>
          <h3 className="text-sm font-semibold text-gray-900">Permissions</h3>
          <p className="text-xs text-gray-500">
            Sélectionnez les droits à attribuer — basés sur les fonctionnalités réelles
          </p>
        </div>
        <span className={`text-xs font-medium px-2 py-1 rounded-full ${
          totalGranted === 0
            ? 'text-gray-400 bg-gray-100'
            : totalGranted === totalPerms
              ? 'text-green-700 bg-green-100'
              : 'text-blue-700 bg-blue-100'
        }`}>
          {totalGranted}/{totalPerms} permissions
        </span>
      </div>

      {/* Quick actions */}
      <div className="flex gap-2 mb-3">
        <button
          type="button"
          onClick={() => {
            if (disabled) return;
            const all = PERMISSIONS_SCHEMA.flatMap(s => getSectionPermissionIds(s));
            onChange(all);
          }}
          disabled={disabled}
          className="text-xs text-blue-600 hover:text-blue-800 disabled:opacity-50"
        >
          Tout cocher
        </button>
        <span className="text-xs text-gray-300">|</span>
        <button
          type="button"
          onClick={() => { if (!disabled) onChange([]); }}
          disabled={disabled}
          className="text-xs text-blue-600 hover:text-blue-800 disabled:opacity-50"
        >
          Tout décocher
        </button>
        <span className="text-xs text-gray-300">|</span>
        <button
          type="button"
          onClick={() => {
            setExpandedSections(prev => {
              if (prev.size === PERMISSIONS_SCHEMA.length) return new Set();
              return new Set(PERMISSIONS_SCHEMA.map(s => s.id));
            });
          }}
          className="text-xs text-gray-500 hover:text-gray-700"
        >
          {expandedSections.size === PERMISSIONS_SCHEMA.length ? 'Tout replier' : 'Tout déplier'}
        </button>
      </div>

      {/* Sections */}
      <div className="border border-gray-200 rounded-lg overflow-hidden">
        {PERMISSIONS_SCHEMA.map(section => renderSection(section))}
      </div>
    </div>
  );
}
