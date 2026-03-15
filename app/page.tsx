"use client";

import { useState, useEffect, useCallback } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Header from '../components/layout/Header';
import Sidebar from '../components/layout/Sidebar';
import NotificationSystem from '../components/layout/NotificationSystem';
import AuthGuard from '../components/layout/AuthGuard';
import { useAuthContext } from '../contexts/AuthContext';
import { EstablishmentProvider, useEstablishment } from '../contexts/EstablishmentContext';

import ReservationsPage from '../components/pages/ReservationsPage';

import GestionPage from '../components/pages/GestionPage';
import GestionEtablissementPage from '../components/pages/GestionEtablissementPage';

import OperateursTable from '../components/features/OperateursTable';
import ChambresPage from '../components/pages/ChambresPage';
import ClientsSection from '../components/features/ClientsSection';

import ComptabilitePage from '../components/pages/ComptabilitePage';
import AnalyticsConfigPage from '../components/pages/AnalyticsConfigPage';

import ParametresPage from '../components/pages/ParametresPage';

import ReportsPage from '../components/pages/ReportsPage';
import MaintenanceManagement from '../components/features/MaintenanceManagement';
import { 
  generateHotels, 
  generateReservations, 
  generateOperateursSociaux, 
  generateConventionsPrix, 
  generateProcessusReservations,
  generateConversations,
  generateMessages,
  generateUsers,
  generateDocumentTemplates
} from '../utils/dataGenerators';
import { Calendar } from 'lucide-react';
import { Hotel, Reservation, OperateurSocial, ConventionPrix, ProcessusReservation, Message, Conversation, DashboardStats, User, DocumentTemplate } from '../types/index';
import { useNotifications } from '../hooks/useNotifications';
import { supabase } from '../lib/supabase';

interface HomePageProps {
  selectedHotel: number | null;
  setSelectedHotel: (hotelId: number | null) => void;
  onHotelsLoaded: (hotels: Hotel[]) => void;
}

function HomePage({ selectedHotel: selectedHotelProp, setSelectedHotel: setSelectedHotelProp, onHotelsLoaded }: HomePageProps) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const tabFromUrl = searchParams.get('tab');

  const [activeTab, setActiveTab] = useState(tabFromUrl || 'reservations');

  const handleTabChange = useCallback((tab: string) => {
    setActiveTab(tab);
    router.replace(`/?tab=${tab}`, { scroll: false });
  }, [router]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // Données
  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [operateurs, setOperateurs] = useState<OperateurSocial[]>([]);
  const [conventions, setConventions] = useState<ConventionPrix[]>([]);
  const [processus, setProcessus] = useState<ProcessusReservation[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [templates, setTemplates] = useState<DocumentTemplate[]>([]);
  
  // Utiliser les props pour l'établissement sélectionné
  const selectedHotel = selectedHotelProp;
  const setSelectedHotel = setSelectedHotelProp;

  // État pour les fonctionnalités activées/désactivées
  const [features, setFeatures] = useState({
    operateursSociaux: true,

    statistiques: true,
    notifications: true
  });

  // Hooks
  const { notifications, addNotification, removeNotification } = useNotifications();

  // Synchroniser activeTab avec l'URL
  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam) {
      // Map des redirections pour différents formats de tabs
      const tabMapping: { [key: string]: string } = {
        'reservations': 'reservations-liste',
        'reservations-liste': 'reservations-liste',
        'chambres': 'chambres',
        'clients': 'clients',
        // Ajoutez d'autres mappings si nécessaire
      };
      
      const mappedTab = tabMapping[tabParam] || tabParam;
      if (mappedTab !== activeTab) setActiveTab(mappedTab);
    }
  }, [searchParams]);

  // Fonctions pour gérer les paramètres
  const handleFeatureToggle = (feature: string, enabled: boolean) => {
    setFeatures(prev => ({
      ...prev,
      [feature]: enabled
    }));
  };

  const handleSaveSettings = () => {
    addNotification('success', 'Paramètres sauvegardés avec succès');
  };

  const handleResetSettings = () => {
    addNotification('info', 'Paramètres réinitialisés');
  };

  const handleReservationSelect = (reservation: Reservation) => {
    addNotification('info', `Réservation sélectionnée : ${reservation.usager}`);
  };

  const handleOperateurSelect = (operateur: OperateurSocial) => {
    addNotification('info', `Opérateur sélectionné : ${operateur.nom} ${operateur.prenom}`);
  };

  const handleSendMessage = (conversationId: number, contenu: string) => {
    addNotification('success', 'Message envoyé avec succès');
  };

  // Fonctions de gestion des utilisateurs
  const handleUserCreate = (user: Omit<User, 'id'>) => {
    const newUser = { ...user, id: Math.max(...users.map(u => u.id), 0) + 1 };
    setUsers(prev => [...prev, newUser]);
    addNotification('success', 'Utilisateur créé avec succès');
  };

  const handleUserUpdate = (id: number, updates: Partial<User>) => {
    setUsers(prev => prev.map(user => 
      user.id === id ? { ...user, ...updates } : user
    ));
    addNotification('success', 'Utilisateur modifié avec succès');
  };

  const handleUserDelete = (id: number) => {
    setUsers(prev => prev.filter(user => user.id !== id));
    addNotification('success', 'Utilisateur supprimé avec succès');
  };

  const handleUserToggleStatus = (id: number) => {
    setUsers(prev => prev.map(user => 
      user.id === id ? { ...user, statut: user.statut === 'actif' ? 'inactif' : 'actif' } : user
    ));
    addNotification('success', 'Statut utilisateur modifié');
  };

  // Fonctions de gestion des templates de documents
  const handleTemplateCreate = (template: Omit<DocumentTemplate, 'id'>) => {
    const newTemplate = { ...template, id: Math.max(...templates.map(t => t.id), 0) + 1 };
    setTemplates(prev => [...prev, newTemplate]);
    addNotification('success', 'Modèle de document créé avec succès');
  };

  const handleTemplateUpdate = (id: number, updates: Partial<DocumentTemplate>) => {
    setTemplates(prev => prev.map(template => 
      template.id === id ? { ...template, ...updates, dateModification: new Date().toLocaleDateString('fr-FR') } : template
    ));
    addNotification('success', 'Modèle de document modifié avec succès');
  };

  const handleTemplateDelete = (id: number) => {
    setTemplates(prev => prev.filter(template => template.id !== id));
    addNotification('success', 'Modèle de document supprimé avec succès');
  };

  const handleTemplateDuplicate = (id: number) => {
    const template = templates.find(t => t.id === id);
    if (template) {
      const newTemplate = {
        ...template,
        id: Math.max(...templates.map(t => t.id), 0) + 1,
        nom: `${template.nom} (copie)`,
        dateCreation: new Date().toLocaleDateString('fr-FR'),
        dateModification: new Date().toLocaleDateString('fr-FR')
      };
      setTemplates(prev => [...prev, newTemplate]);
      addNotification('success', 'Modèle de document dupliqué avec succès');
    }
  };

  // Chargement des données depuis Supabase
  useEffect(() => {
    const loadDataFromSupabase = async () => {
      setIsLoading(true);
      setError(null);
      
      let transformedHotels: Hotel[] = [];
      let transformedOperateurs: OperateurSocial[] = [];
      
      try {
        // Charger les hôtels depuis Supabase (avec timeout pour éviter blocage)
        const hotelsAbort = new AbortController();
        const hotelsTimeoutId = setTimeout(() => hotelsAbort.abort(), 10000);
        const hotelsPromise = supabase.from('hotels').select('*').order('nom').abortSignal(hotelsAbort.signal);
        const hotelsResult = await hotelsPromise.then(
          (res) => { clearTimeout(hotelsTimeoutId); return res; },
          () => { clearTimeout(hotelsTimeoutId); return { data: null, error: { message: 'Timeout' } }; }
        );

        if (hotelsResult.error || !hotelsResult.data) {
          const fallbackHotels = generateHotels();
          setHotels(fallbackHotels);
          transformedHotels = fallbackHotels;
          onHotelsLoaded(fallbackHotels);
        } else {
          transformedHotels = hotelsResult.data.map((hotel: any) => ({
            id: hotel.id,
            nom: hotel.nom,
            adresse: hotel.adresse,
            ville: hotel.ville,
            codePostal: hotel.code_postal,
            telephone: hotel.telephone || '',
            email: hotel.email || '',
            gestionnaire: hotel.gestionnaire || 'Non spécifié',
            statut: hotel.statut || 'ACTIF',
            chambresTotal: hotel.chambres_total || 0,
            chambresOccupees: hotel.chambres_occupees || 0,
            tauxOccupation: hotel.taux_occupation || 0
          }));
          setHotels(transformedHotels);
          onHotelsLoaded(transformedHotels);
        }

        // Charger les opérateurs sociaux depuis Supabase
        const operateursAbort = new AbortController();
        const operateursTimeoutId = setTimeout(() => operateursAbort.abort(), 10000);
        const operateursPromise = supabase.from('operateurs_sociaux').select('*').order('nom').abortSignal(operateursAbort.signal);
        const operateursResult = await operateursPromise.then(
          (res) => { clearTimeout(operateursTimeoutId); return res; },
          () => { clearTimeout(operateursTimeoutId); return { data: null, error: { message: 'Timeout' } }; }
        );

        if (operateursResult.error || !operateursResult.data) {
          const fallbackOperateurs = generateOperateursSociaux();
          setOperateurs(fallbackOperateurs);
          transformedOperateurs = fallbackOperateurs;
        } else {
          transformedOperateurs = operateursResult.data.map((operateur: any) => ({
            id: operateur.id,
            nom: operateur.nom,
            prenom: operateur.prenom,
            organisation: operateur.type_organisme,
            telephone: operateur.telephone,
            email: operateur.email,
            statut: operateur.statut,
            specialite: 'Accompagnement global',
            zoneIntervention: operateur.ville,
            nombreReservations: 0,
            dateCreation: operateur.created_at ? new Date(operateur.created_at).toLocaleDateString('fr-FR') : '',
            notes: ''
          }));
          setOperateurs(transformedOperateurs);
        }

        // Utiliser les données de fallback pour les autres tables (à implémenter plus tard)
        setReservations(generateReservations());
        setConventions(generateConventionsPrix(transformedOperateurs, transformedHotels));
        setProcessus(generateProcessusReservations(generateReservations()));
        setConversations(generateConversations(transformedOperateurs));
        setMessages(generateMessages(generateConversations(transformedOperateurs)));
        setUsers(generateUsers(transformedHotels));
        setTemplates(generateDocumentTemplates());
      } catch (error) {
        console.error('Erreur lors du chargement des données:', error);
        setError('Erreur lors du chargement des données');
      } finally {
        setIsLoading(false);
      }
    };

    loadDataFromSupabase();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Charger les paramètres au démarrage
  useEffect(() => {
    const savedFeatures = localStorage.getItem('soliReserveFeatures');
    if (savedFeatures) {
      try {
        const parsedFeatures = JSON.parse(savedFeatures);
        setFeatures(parsedFeatures);
      } catch (error) {
        // Error occurred while loading settings
      }
    }
  }, []);

  // Filtrer les données selon l'établissement sélectionné
  const filteredHotels = selectedHotel ? hotels.filter(h => h.id === selectedHotel) : hotels;
  const filteredReservations = selectedHotel ? reservations.filter(r => {
    const hotel = hotels.find(h => h.id === selectedHotel);
    return hotel && r.hotel === hotel.nom;
  }) : reservations;
  
  // Filtrer les opérateurs selon l'établissement sélectionné (via les conventions)
  const filteredOperateurs = selectedHotel ? operateurs.filter(operateur => {
    // Vérifier si l'opérateur a des conventions avec l'établissement sélectionné
    const hasConventionWithHotel = conventions.some(convention => 
      convention.operateurId === operateur.id && convention.hotelId === selectedHotel
    );
    return hasConventionWithHotel;
  }) : operateurs;
  
  // Filtrer les conventions selon l'établissement sélectionné
  const filteredConventions = selectedHotel ? conventions.filter(convention => 
    convention.hotelId === selectedHotel
  ) : conventions;
  
  // Filtrer les conversations selon l'établissement sélectionné (via les opérateurs)
  const filteredConversations = selectedHotel ? conversations.filter(conversation => {
    const operateur = filteredOperateurs.find(op => op.id === conversation.operateurId);
    return operateur !== undefined;
  }) : conversations;

  // Calcul des stats pour Dashboard
  const dashboardStats: DashboardStats = {
    totalHotels: filteredHotels.length,
    activeHotels: filteredHotels.filter(h => h.statut === 'ACTIF').length,
    totalChambres: filteredHotels.reduce((sum, h) => sum + h.chambresTotal, 0),
    chambresOccupees: filteredHotels.reduce((sum, h) => sum + h.chambresOccupees, 0),
    tauxOccupationMoyen: filteredHotels.length > 0 ? Math.round(filteredHotels.reduce((sum, h) => sum + h.tauxOccupation, 0) / filteredHotels.length) : 0,
    reservationsActives: filteredReservations.filter(r => r.statut === 'EN_COURS' || r.statut === 'CONFIRMEE').length,
    revenusMensuel: 12000,
    totalOperateurs: filteredOperateurs.length,
    operateursActifs: filteredOperateurs.filter(o => o.statut === 'actif').length,
  };

  const { hasPermission } = useAuthContext();

  // Map activeTab to granular permission key for route protection
  const getTabPermission = (tab: string): string | null => {
    const map: Record<string, string> = {
      'reservations-disponibilite': 'reserver.voir',
      'reservations-calendrier': 'calendrier.voir',
      'reservations-liste': 'reservations.voir_liste',
      'reservations': 'reservations.voir_liste',
      'availability-search': 'reserver.voir',
      'maintenance': 'maintenance.voir',
      'analyses-donnees': 'analyses.voir',
      'analyses-donnees-config': 'analyses.voir',
      'comptabilite': 'comptabilite.voir',
      'clients': 'clients.voir',
      'gestion-etablissement': 'etablissements.voir',
      'parametres': 'parametres.voir',
      'chambres': 'chambres.voir',
      'operateurs': 'prescripteurs.voir',
    };
    return map[tab] || null;
  };

  // Rendu du contenu principal
  const renderMainContent = () => {
    if (isLoading) {
      return (
        <div className="flex items-center justify-center min-h-screen">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Chargement en cours...</p>
          </div>
        </div>
      );
    }

    if (error) {
      return (
        <div className="flex items-center justify-center min-h-screen">
          <div className="text-center">
            <h2 className="text-2xl font-bold text-red-600 mb-4">Erreur de chargement</h2>
            <p className="text-gray-600 mb-4">{error}</p>
            <button 
              onClick={() => window.location.reload()} 
              className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
            >
              Recharger la page
            </button>
          </div>
        </div>
      );
    }

    // Check permission for current tab
    const requiredPerm = getTabPermission(activeTab);
    if (requiredPerm && !hasPermission(requiredPerm)) {
      return (
        <div className="flex items-center justify-center py-20">
          <div className="text-center max-w-md">
            <div className="w-16 h-16 mx-auto bg-red-100 rounded-full flex items-center justify-center mb-4">
              <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
            </div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">Accès non autorisé</h2>
            <p className="text-gray-600">Vous n'avez pas les permissions nécessaires pour accéder à cette section.</p>
          </div>
        </div>
      );
    }

    switch (activeTab) {
      case 'availability-search':
      case 'reservations':
      case 'reservations-disponibilite':
      case 'reservations-liste':
      case 'reservations-calendrier':
        return (
          <ReservationsPage
            hotels={filteredHotels}
            operateurs={operateurs}
            templates={templates}
            selectedHotel={selectedHotel ? hotels.find(h => h.id === selectedHotel)?.nom : undefined}
            onReservationSelect={handleReservationSelect}
            activeSubTab={activeTab}
          />
        );
      case 'chambres':
        return (
          <ChambresPage 
            selectedHotel={selectedHotel ? hotels.find(h => h.id === selectedHotel) || null : null} 
            onActionClick={(action) => {
              // Room action triggered
              addNotification('info', `Action chambre: ${action}`);
            }}
          />
        );
      case 'gestion':
        return <GestionPage selectedHotel={selectedHotel ? hotels.find(h => h.id === selectedHotel) || null : null} />;



      case 'operateurs':
        if (!features.operateursSociaux) {
          return (
            <div className="text-center py-12">
              <h2 className="text-2xl font-bold text-gray-900 mb-4">Fonctionnalité désactivée</h2>
              <p className="text-gray-600">La gestion des clients a été désactivée dans les paramètres.</p>
            </div>
          );
        }
        return (
          <OperateursTable
            operateurs={filteredOperateurs}
            onOperateurSelect={handleOperateurSelect}
          />
        );

      case 'gestion-etablissement':
        return <GestionEtablissementPage />;

      case 'analyses-donnees':
        return <ReportsPage hotels={hotels} selectedHotelId={selectedHotel} onConfigureClick={() => handleTabChange('analyses-donnees-config')} />;

      case 'analyses-donnees-config':
        return <AnalyticsConfigPage onBack={() => handleTabChange('analyses-donnees')} />;

      case 'maintenance':
        return (
          <MaintenanceManagement 
            selectedHotel={selectedHotel ? hotels.find(h => h.id === selectedHotel) || null : null}
          />
        );

      case 'comptabilite':
      case 'comptabilite-journaux':
      case 'comptabilite-facturation-paiements':
      case 'comptabilite-analytique':
      case 'comptabilite-exports':
      case 'comptabilite-tva-taxes':
      case 'comptabilite-clients':
        return (
          <ComptabilitePage 
            hotels={hotels} 
            selectedHotelId={selectedHotel || undefined}
            activeSubTab={activeTab}
          />
        );

      case 'clients':
        return (
          <div className="space-y-6">
            <ClientsSection />
          </div>
        );

      case 'parametres':
        return (
          <div className="space-y-6">
            <ParametresPage
              features={features}
              selectedHotel={selectedHotel}
              hotels={hotels}
              templates={templates}
              operateurs={filteredOperateurs}
              reservations={reservations.map(reservation => ({
                id: reservation.id,
                numero: reservation.chambre || '',
                usager: reservation.usager || '',
                hotel: reservation.hotel || ''
              }))}
              agents={users.map(user => ({
                id: user.id,
                nom: user.nom,
                prenom: user.prenom,
                role: user.role || 'utilisateur'
              }))}
              onFeatureToggle={handleFeatureToggle}
              onHotelSelect={(hotelId) => setSelectedHotel(hotelId)}
              onHotelCreate={(hotel) => {
                const newHotel = { ...hotel, id: Math.max(...hotels.map(h => h.id), 0) + 1 };
                setHotels(prev => [...prev, newHotel]);
                addNotification('success', 'Établissement créé avec succès');
              }}
              onSaveSettings={handleSaveSettings}
              onResetSettings={handleResetSettings}
              onTemplateCreate={handleTemplateCreate}
              onTemplateUpdate={handleTemplateUpdate}
              onTemplateDelete={handleTemplateDelete}
              onTemplateDuplicate={handleTemplateDuplicate}
              onOperateurSelect={handleOperateurSelect}
            />
          </div>
        );
      default:
        return (
          <div className="text-center py-12">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Onglet en cours de développement</h2>
            <p className="text-gray-600">Cette fonctionnalité sera bientôt disponible.</p>
          </div>
        );
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Header notifications={[]} onNotificationClick={() => {}} />
      <NotificationSystem 
        notifications={notifications}
        onRemoveNotification={removeNotification}
      />
      <div className="flex">
        <Sidebar
          activeTab={activeTab}
          onTabChange={handleTabChange}
          features={features}
        />
        <main className="flex-1 p-6 min-w-0">
          {renderMainContent()}
        </main>
      </div>
    </div>
  );
}

// Composant wrapper qui utilise le contexte
function HomePageWithContext() {
  const { selectedHotelId: selectedHotelFromContext, setSelectedHotelId: setSelectedHotelContext, setAvailableHotels } = useEstablishment();
  const [localSelectedHotel, setLocalSelectedHotel] = useState<number | null>(null);
  const [hotels, setHotels] = useState<Hotel[]>([]);
  
  // Synchroniser avec le contexte lors du chargement initial
  useEffect(() => {
    if (selectedHotelFromContext !== null && localSelectedHotel === null) {
      setLocalSelectedHotel(selectedHotelFromContext);
    }
  }, [selectedHotelFromContext, localSelectedHotel]);
  
  // Synchroniser les changements locaux vers le contexte
  const handleSetSelectedHotel = (hotelId: number | null) => {
    setLocalSelectedHotel(hotelId);
    setSelectedHotelContext(hotelId);
  };
  
  // Passer les hôtels au contexte lors du chargement
  useEffect(() => {
    if (hotels.length > 0) {
      setAvailableHotels(hotels);
    }
  }, [hotels, setAvailableHotels]);
  
  return <HomePage 
    selectedHotel={localSelectedHotel || selectedHotelFromContext} 
    setSelectedHotel={handleSetSelectedHotel}
    onHotelsLoaded={setHotels}
  />;
}

export default function Home() {
  return (
    <AuthGuard>
      <EstablishmentProvider>
        <HomePageWithContext />
      </EstablishmentProvider>
    </AuthGuard>
  );
} 