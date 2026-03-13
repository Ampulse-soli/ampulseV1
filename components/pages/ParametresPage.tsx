import { useState } from 'react';
import {
  Settings,
  Users,
  FileText,
  History
} from 'lucide-react';
import { Hotel, DocumentTemplate } from '../../types';
import { useAuthContext } from '../../contexts/AuthContext';
import UsersManagement from '../features/UsersManagement';
import DocumentsManagement from '../features/DocumentsManagement';
import ModificationHistory from '../features/ModificationHistory';

interface ParametresPageProps {
  features: {
    operateursSociaux: boolean;
    statistiques: boolean;
    notifications: boolean;
  };
  selectedHotel?: number | null;
  hotels?: Array<{ id: number; nom: string }>;
  templates?: DocumentTemplate[];
  operateurs?: any[];
  reservations?: Array<{ id: number; numero: string; usager: string; hotel: string }>;
  agents?: Array<{ id: number; nom: string; prenom: string; role: string }>;
  onFeatureToggle: (feature: string, enabled: boolean) => void;
  onHotelSelect: (hotelId: number | null) => void;
  onHotelCreate?: (hotel: Omit<Hotel, 'id'>) => void;
  onSaveSettings: () => void;
  onResetSettings: () => void;
  onTemplateCreate?: (template: Omit<DocumentTemplate, 'id'>) => void;
  onTemplateUpdate?: (id: number, updates: Partial<DocumentTemplate>) => void;
  onTemplateDelete?: (id: number) => void;
  onTemplateDuplicate?: (id: number) => void;
  onOperateurSelect?: (operateur: any) => void;
}

export default function ParametresPage({
  features,
  templates,
  reservations = [],
  agents = [],
  onFeatureToggle,
  onTemplateCreate,
  onTemplateUpdate,
  onTemplateDelete,
  onTemplateDuplicate,
}: ParametresPageProps) {
  const [activeTab, setActiveTab] = useState('general');
  const { hasPermission } = useAuthContext();

  // Filter tabs based on permissions
  const allTabs = [
    { id: 'general', label: 'Général', icon: <Settings className="h-4 w-4" />, module: 'parametres' },
    { id: 'utilisateurs', label: 'Utilisateurs', icon: <Users className="h-4 w-4" />, module: 'utilisateurs' },
    { id: 'documents', label: 'Documents', icon: <FileText className="h-4 w-4" />, module: 'documents' },
    { id: 'historique', label: 'Historique', icon: <History className="h-4 w-4" />, module: 'parametres' },
  ];

  const visibleTabs = allTabs.filter(tab => hasPermission(tab.module, 'view'));

  const renderContent = () => {
    switch (activeTab) {
      case 'general':
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-bold text-gray-900 mb-4">Paramètres généraux</h2>
              <p className="text-gray-600 mb-6">Configurez les fonctionnalités principales de votre application</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <h3 className="font-semibold text-gray-800">Fonctionnalités principales</h3>
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3 border border-gray-200 rounded-lg">
                    <div>
                      <div className="font-medium">Gestion des clients</div>
                      <div className="text-sm text-gray-600">Associations, entreprises et particuliers</div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <span className={`px-2 py-1 rounded text-xs ${
                        features.operateursSociaux ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                      }`}>
                        {features.operateursSociaux ? 'Activé' : 'Désactivé'}
                      </span>
                      <button
                        onClick={() => onFeatureToggle('operateursSociaux', !features.operateursSociaux)}
                        className="text-blue-600 hover:text-blue-800 text-sm"
                      >
                        {features.operateursSociaux ? 'Désactiver' : 'Activer'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <h3 className="font-semibold text-gray-800">Fonctionnalités avancées</h3>
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3 border border-gray-200 rounded-lg">
                    <div>
                      <div className="font-medium">Statistiques</div>
                      <div className="text-sm text-gray-600">Tableaux de bord et rapports</div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <span className={`px-2 py-1 rounded text-xs ${
                        features.statistiques ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                      }`}>
                        {features.statistiques ? 'Activé' : 'Désactivé'}
                      </span>
                      <button
                        onClick={() => onFeatureToggle('statistiques', !features.statistiques)}
                        className="text-blue-600 hover:text-blue-800 text-sm"
                      >
                        {features.statistiques ? 'Désactiver' : 'Activer'}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between p-3 border border-gray-200 rounded-lg">
                    <div>
                      <div className="font-medium">Notifications</div>
                      <div className="text-sm text-gray-600">Alertes en temps réel</div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <span className={`px-2 py-1 rounded text-xs ${
                        features.notifications ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                      }`}>
                        {features.notifications ? 'Activé' : 'Désactivé'}
                      </span>
                      <button
                        onClick={() => onFeatureToggle('notifications', !features.notifications)}
                        className="text-blue-600 hover:text-blue-800 text-sm"
                      >
                        {features.notifications ? 'Désactiver' : 'Activer'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );

      case 'utilisateurs':
        return <UsersManagement />;

      case 'documents':
        return (
          <DocumentsManagement
            templates={templates || []}
            onTemplateCreate={onTemplateCreate || (() => {})}
            onTemplateUpdate={onTemplateUpdate || (() => {})}
            onTemplateDelete={onTemplateDelete || (() => {})}
            onTemplateDuplicate={onTemplateDuplicate || (() => {})}
          />
        );

      case 'historique':
        return (
          <div className="space-y-6">
            <ModificationHistory
              reservations={reservations}
              agents={agents}
            />
          </div>
        );

      default:
        return <div>Page non trouvée</div>;
    }
  };

  return (
    <div>
      <div className="bg-white border-b border-gray-200 mb-6">
        <div className="px-6 py-4">
          <div className="flex justify-between items-center mb-4">
            <div className="flex space-x-1">
              {visibleTabs.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    className={`flex items-center space-x-2 px-4 py-2 rounded-md text-sm font-medium ${
                      isActive
                        ? 'bg-blue-600 text-white'
                        : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                    }`}
                    onClick={() => setActiveTab(item.id)}
                  >
                    {item.icon && <span>{item.icon}</span>}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
      <div className="px-6">
        {renderContent()}
      </div>
    </div>
  );
}
