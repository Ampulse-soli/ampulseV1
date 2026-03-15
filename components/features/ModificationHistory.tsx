"use client";

import { useState, useEffect, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import {
  History,
  Filter,
  Search,
  User,
  Calendar,
  Building2,
  Edit,
  Plus,
  Trash2,
  Eye,
  RefreshCw
} from 'lucide-react';
import { useAuditLogs, type AuditLogEntry } from '@/hooks/useAuditLog';

// Display record mapped from AuditLogEntry
interface ModificationRecord {
  id: number;
  timestamp: string;
  agent: {
    id: string;
    nom: string;
    prenom: string;
    role: string;
  };
  reservation?: {
    id: number;
    numero: string;
  };
  action: 'create' | 'update' | 'delete';
  module: string;
  description: string;
  details?: string;
}

export default function ModificationHistory(_props?: { reservations?: any; agents?: any }) {
  // Filtres
  const [selectedReservation, setSelectedReservation] = useState<string>('all');
  const [selectedAgent, setSelectedAgent] = useState<string>('all');
  const [selectedAction, setSelectedAction] = useState<string>('all');
  const [selectedModule, setSelectedModule] = useState<string>('all');
  const [dateRange, setDateRange] = useState({ startDate: '', endDate: '' });
  const [searchTerm, setSearchTerm] = useState('');

  // Debounced search for server queries
  const [debouncedSearch, setDebouncedSearch] = useState('');

  useEffect(() => {
    const timeout = setTimeout(() => setDebouncedSearch(searchTerm), 300);
    return () => clearTimeout(timeout);
  }, [searchTerm]);

  // Fetch audit logs from Supabase with server-side filters
  const { logs, loading, error, refresh } = useAuditLogs({
    action: selectedAction,
    module: selectedModule,
    user_id: selectedAgent,
    reservation_id: selectedReservation,
    search: debouncedSearch || undefined,
    startDate: dateRange.startDate || undefined,
    endDate: dateRange.endDate || undefined,
  });

  // Map AuditLogEntry → ModificationRecord for display
  const modifications: ModificationRecord[] = useMemo(() => {
    return logs.map((log: AuditLogEntry) => ({
      id: log.id,
      timestamp: log.created_at,
      agent: {
        id: log.user_id || 'system',
        nom: log.user_nom,
        prenom: log.user_prenom,
        role: log.user_role,
      },
      reservation: log.reservation_id ? {
        id: log.reservation_id,
        numero: log.reservation_numero || `RES-${log.reservation_id}`,
      } : undefined,
      action: log.action,
      module: log.module,
      description: log.description,
      details: log.details || undefined,
    }));
  }, [logs]);

  // Extract unique agents from logs for the filter dropdown
  const uniqueAgents = useMemo(() => {
    const map = new Map<string, { id: string; nom: string; prenom: string; role: string }>();
    logs.forEach(log => {
      const key = log.user_id || `${log.user_nom}-${log.user_prenom}`;
      if (!map.has(key)) {
        map.set(key, {
          id: log.user_id || key,
          nom: log.user_nom,
          prenom: log.user_prenom,
          role: log.user_role,
        });
      }
    });
    return Array.from(map.values());
  }, [logs]);

  // Extract unique reservations from logs for the filter dropdown
  const uniqueReservations = useMemo(() => {
    const map = new Map<number, { id: number; numero: string }>();
    logs.forEach(log => {
      if (log.reservation_id && !map.has(log.reservation_id)) {
        map.set(log.reservation_id, {
          id: log.reservation_id,
          numero: log.reservation_numero || `RES-${log.reservation_id}`,
        });
      }
    });
    return Array.from(map.values());
  }, [logs]);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 20;

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedAction, selectedModule, selectedAgent, selectedReservation, debouncedSearch, dateRange]);

  const totalPages = Math.ceil(modifications.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentModifications = modifications.slice(startIndex, endIndex);

  const getActionIcon = (action: string) => {
    switch (action) {
      case 'create': return <Plus className="h-4 w-4 text-green-600" />;
      case 'update': return <Edit className="h-4 w-4 text-blue-600" />;
      case 'delete': return <Trash2 className="h-4 w-4 text-red-600" />;
      default: return <Eye className="h-4 w-4 text-gray-600" />;
    }
  };

  const getActionColor = (action: string) => {
    switch (action) {
      case 'create': return 'bg-green-100 text-green-800';
      case 'update': return 'bg-blue-100 text-blue-800';
      case 'delete': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getActionLabel = (action: string) => {
    switch (action) {
      case 'create': return 'CREATION';
      case 'update': return 'MODIFICATION';
      case 'delete': return 'SUPPRESSION';
      default: return action.toUpperCase();
    }
  };

  const getRoleColor = (role: string) => {
    switch (role) {
      case 'admin': return 'bg-purple-100 text-purple-800';
      case 'manager': return 'bg-blue-100 text-blue-800';
      case 'superviseur': return 'bg-orange-100 text-orange-800';
      case 'receptionniste': return 'bg-green-100 text-green-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getModuleLabel = (module: string) => {
    const labels: Record<string, string> = {
      reservation: 'Réservation',
      client: 'Client',
      hotel: 'Établissement',
      chambre: 'Chambre',
      usager: 'Usager',
      prescripteur: 'Prescripteur',
      convention_prix: 'Convention de prix',
      maintenance: 'Maintenance',
      comptabilite: 'Comptabilité',
      document: 'Document',
      utilisateur: 'Utilisateur',
      system: 'Système',
    };
    return labels[module] || module;
  };

  const resetFilters = () => {
    setSelectedReservation('all');
    setSelectedAgent('all');
    setSelectedAction('all');
    setSelectedModule('all');
    setDateRange({ startDate: '', endDate: '' });
    setSearchTerm('');
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <History className="h-5 w-5 mr-2" />
            Historique de modifications
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-8">
            <RefreshCw className="h-6 w-6 animate-spin text-gray-400" />
            <span className="ml-2 text-gray-600">Chargement de l&apos;historique...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center">
            <History className="h-5 w-5 mr-2" />
            Historique de modifications
          </div>
          <div className="flex items-center space-x-2">
            <Button variant="outline" size="sm" onClick={refresh}>
              <RefreshCw className="h-4 w-4 mr-1" />
              Actualiser
            </Button>
            <Badge variant="secondary">
              {modifications.length} modification{modifications.length !== 1 ? 's' : ''}
            </Badge>
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Error display */}
        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
            {error}
          </div>
        )}

        {/* Filtres */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-medium text-gray-900">Filtres</h3>
            <Button variant="outline" size="sm" onClick={resetFilters}>
              <Filter className="h-4 w-4 mr-1" />
              Réinitialiser
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* Recherche */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Recherche
              </label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                <input
                  type="text"
                  placeholder="Rechercher dans l'historique..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            {/* Filtre par réservation */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Réservation
              </label>
              <select
                value={selectedReservation}
                onChange={(e) => setSelectedReservation(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">Toutes les réservations</option>
                {uniqueReservations.map(res => (
                  <option key={res.id} value={res.id}>
                    {res.numero}
                  </option>
                ))}
              </select>
            </div>

            {/* Filtre par agent */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Agent
              </label>
              <select
                value={selectedAgent}
                onChange={(e) => setSelectedAgent(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">Tous les agents</option>
                {uniqueAgents.map(agent => (
                  <option key={agent.id} value={agent.id}>
                    {agent.prenom} {agent.nom} ({agent.role})
                  </option>
                ))}
              </select>
            </div>

            {/* Filtre par action */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Action
              </label>
              <select
                value={selectedAction}
                onChange={(e) => setSelectedAction(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">Toutes les actions</option>
                <option value="create">Création</option>
                <option value="update">Modification</option>
                <option value="delete">Suppression</option>
              </select>
            </div>

            {/* Filtre par module */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Module
              </label>
              <select
                value={selectedModule}
                onChange={(e) => setSelectedModule(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">Tous les modules</option>
                <option value="reservation">Réservations</option>
                <option value="client">Clients</option>
                <option value="hotel">Établissements</option>
                <option value="chambre">Chambres</option>
                <option value="usager">Usagers</option>
                <option value="prescripteur">Prescripteurs</option>
                <option value="convention_prix">Conventions de prix</option>
                <option value="maintenance">Maintenance</option>
                <option value="utilisateur">Utilisateurs</option>
                <option value="system">Système</option>
              </select>
            </div>

            {/* Filtre par date */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Période
              </label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={dateRange.startDate}
                  onChange={(e) => setDateRange(prev => ({ ...prev, startDate: e.target.value }))}
                  className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <input
                  type="date"
                  value={dateRange.endDate}
                  onChange={(e) => setDateRange(prev => ({ ...prev, endDate: e.target.value }))}
                  className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Liste des modifications */}
        <div className="space-y-3">
          {currentModifications.length > 0 ? (
            currentModifications.map((modification) => (
              <div key={modification.id} className="p-4 border border-gray-200 rounded-lg hover:bg-gray-50">
                <div className="flex items-start justify-between">
                  <div className="flex items-start space-x-3">
                    <div className="p-2 bg-gray-100 rounded-lg">
                      {getActionIcon(modification.action)}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center space-x-2 mb-1 flex-wrap gap-y-1">
                        <h4 className="font-medium text-gray-900">{modification.description}</h4>
                        <Badge className={getActionColor(modification.action)}>
                          {getActionLabel(modification.action)}
                        </Badge>
                        {modification.module && (
                          <Badge variant="outline" className="bg-gray-50">
                            {getModuleLabel(modification.module)}
                          </Badge>
                        )}
                        <Badge variant="outline" className={getRoleColor(modification.agent.role)}>
                          {modification.agent.role}
                        </Badge>
                      </div>

                      <div className="text-sm text-gray-600 space-y-1">
                        <div className="flex items-center space-x-4 flex-wrap gap-y-1">
                          <span className="flex items-center">
                            <User className="h-3 w-3 mr-1" />
                            {modification.agent.prenom} {modification.agent.nom}
                          </span>
                          <span className="flex items-center">
                            <Calendar className="h-3 w-3 mr-1" />
                            {new Date(modification.timestamp).toLocaleString('fr-FR')}
                          </span>
                          {modification.reservation && (
                            <span className="flex items-center">
                              <Building2 className="h-3 w-3 mr-1" />
                              {modification.reservation.numero}
                            </span>
                          )}
                        </div>

                        {modification.details && (
                          <p className="text-gray-500">{modification.details}</p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="text-center py-8">
              <History className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">Aucune modification trouvée</h3>
              <p className="text-gray-500">
                {modifications.length === 0 && !selectedAction && !selectedModule && !searchTerm
                  ? "Aucune action n'a encore été enregistrée. Les modifications effectuées dans la plateforme apparaîtront ici."
                  : "Aucune modification ne correspond aux critères de recherche sélectionnés."
                }
              </p>
            </div>
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between">
            <div className="text-sm text-gray-600">
              Affichage de {startIndex + 1} à {Math.min(endIndex, modifications.length)} sur {modifications.length} modifications
            </div>
            <div className="flex items-center space-x-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                disabled={currentPage === 1}
              >
                Précédent
              </Button>
              <span className="text-sm text-gray-600">
                Page {currentPage} sur {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                disabled={currentPage === totalPages}
              >
                Suivant
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
