'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Calendar,
  User,
  Building2,
  Euro,
  Clock,
  CheckCircle,
  XCircle,
  AlertCircle,
  FileText,
  Plus,
  X,
  Edit,
  Download,
  Phone,
  Mail,
  MapPin,
  Bed,
  Users,
  CreditCard,
  FileCheck,
  CalendarCheck,
  CalendarX,
  Receipt,
  FileDown,
  ArrowLeftRight,
  Eye
} from 'lucide-react';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Badge } from '../ui/badge';
import { Reservation, Hotel, OperateurSocial, DocumentTemplate, ProcessusReservation } from '../../types';
import { ProlongationModal, EndCareModal } from '../modals/Modals';
import { PDFGenerator } from '../../utils/pdfGenerator';
import { ReservationToPDFMapper, ReservationData } from '../../utils/reservationToPDF';
import { useReservationDocuments } from '../../hooks/useReservationDocuments';
import { useReservationProlongations } from '../../hooks/useReservationProlongations';
import { supabase } from '../../lib/supabase';
import ReservationFacturation from '../features/ReservationFacturation';

interface ReservationDetailPageProps {
  reservation: Reservation;
  hotel?: Hotel;
  operateur?: OperateurSocial;
  templates: DocumentTemplate[];
  processus?: ProcessusReservation;
  onUpdateReservation?: (reservation: Reservation) => void;
  onDeleteReservation?: (id: number) => void;
  onConfirmReservation?: (reservation: Reservation) => void;
  onCancelReservation?: (reservation: Reservation) => void;
  onChangeRoom?: (reservation: Reservation) => void;
}

export default function ReservationDetailPage({
  reservation,
  hotel,
  operateur,
  templates,
  processus,
  onUpdateReservation,
  onDeleteReservation,
  onConfirmReservation,
  onCancelReservation,
  onChangeRoom
}: ReservationDetailPageProps) {
  const router = useRouter();
  const [isProlongationModalOpen, setIsProlongationModalOpen] = useState(false);
  const [isEndCareModalOpen, setIsEndCareModalOpen] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewDocName, setPreviewDocName] = useState('');
  const [regenerating, setRegenerating] = useState<number | null>(null);
  const { documents: generatedDocs, hasDocument, getDocumentsByType, recordGeneratedDocument, refreshDocuments } = useReservationDocuments(reservation.id);
  const { prolongations, loading: prolongationsLoading } = useReservationProlongations(reservation.id);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'CONFIRMEE':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'EN_ATTENTE':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'ANNULEE':
        return 'bg-red-100 text-red-800 border-red-200';
      case 'TERMINEE':
        return 'bg-gray-100 text-gray-800 border-gray-200';
      default:
        return 'bg-blue-100 text-blue-800 border-blue-200';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'CONFIRMEE':
        return <CheckCircle className="w-4 h-4" />;
      case 'EN_ATTENTE':
        return <Clock className="w-4 h-4" />;
      case 'ANNULEE':
        return <XCircle className="w-4 h-4" />;
      case 'TERMINEE':
        return <CalendarX className="w-4 h-4" />;
      default:
        return <AlertCircle className="w-4 h-4" />;
    }
  };

  const handleProlongationSubmit = async (prolongationData: any) => {
    try {
      const { createProlongation } = await import('../../hooks/useReservationProlongations').then(() => {
        // Use supabase directly for the creation since we can't use hooks outside component
        return {
          createProlongation: async () => {
            const { data: currentRes } = await supabase
              .from('reservations')
              .select('date_depart, date_arrivee, chambre_id, duree, total_amount, prix')
              .eq('id', reservation.id)
              .single();

            if (!currentRes) throw new Error('Réservation introuvable');

            const dateDebut = currentRes.date_depart;
            const dateFin = prolongationData.nouvelleDateDepart;
            const nuits = Math.ceil((new Date(dateFin).getTime() - new Date(dateDebut).getTime()) / (1000 * 60 * 60 * 24));
            const prixNuit = prolongationData.changementChambre ? (prolongationData.prixParNuit || reservation.prix) : reservation.prix;
            const total = nuits * prixNuit;

            // 1. Insérer la prolongation
            await supabase.from('reservation_prolongations').insert({
              reservation_id: reservation.id,
              date_debut: dateDebut,
              date_fin: dateFin,
              nuits,
              chambre_id: prolongationData.nouvelleChambreId || reservation.chambre_id,
              chambre_numero: prolongationData.nouvelleChambreNumero || reservation.chambre,
              changement_chambre: prolongationData.changementChambre || false,
              ancienne_chambre_id: reservation.chambre_id,
              ancienne_chambre_numero: reservation.chambre,
              prix_nuit: prixNuit,
              total,
              motif: prolongationData.motifProlongation,
            });

            // 2. Mettre à jour la réservation
            const newDuree = Math.ceil((new Date(dateFin).getTime() - new Date(currentRes.date_arrivee).getTime()) / (1000 * 60 * 60 * 24));
            const updateData: Record<string, any> = {
              date_depart: dateFin,
              duree: newDuree,
              total_amount: (currentRes.total_amount || currentRes.prix * currentRes.duree) + total,
            };
            if (prolongationData.changementChambre && prolongationData.nouvelleChambreId) {
              updateData.chambre_id = prolongationData.nouvelleChambreId;
              updateData.room_rate = prixNuit;
              updateData.prix = prixNuit;
            }
            await supabase.from('reservations').update(updateData).eq('id', reservation.id);
          }
        };
      });

      await createProlongation();
      setIsProlongationModalOpen(false);

      // Recharger la page pour refléter les changements
      if (onUpdateReservation) {
        const { data: updated } = await supabase
          .from('reservations')
          .select('*')
          .eq('id', reservation.id)
          .single();
        if (updated) {
          onUpdateReservation({
            ...reservation,
            dateDepart: updated.date_depart,
            duree: updated.duree,
            chambre: updated.chambre_id ? reservation.chambre : reservation.chambre,
          });
        }
      }
    } catch (error) {
      console.error('Erreur prolongation:', error);
      alert('Erreur lors de la prolongation. Veuillez réessayer.');
    }
  };

  const handleEndCareSubmit = (endCareData: any) => {
    console.log('Fin de prise en charge soumise:', endCareData);
    // Ici vous pouvez ajouter la logique pour mettre à jour la réservation
    setIsEndCareModalOpen(false);
  };

  const handleEditReservation = () => {
    console.log('Modification de la réservation:', reservation);
    // Ici vous pouvez ouvrir un modal d'édition ou naviguer vers un formulaire
    // Pour l'instant, on affiche un message dans la console
    alert('Fonctionnalité de modification en cours de développement');
  };

  // Récupère les données enrichies depuis Supabase pour le mapping PDF
  const buildEnrichedData = async (): Promise<ReservationData> => {
    let usagerData = undefined;
    let individusData = undefined;
    let chambreData = undefined;

    // Récupérer les détails de l'usager
    if (reservation.usager_id) {
      const { data: usager } = await supabase
        .from('usagers')
        .select('id, nom, prenom, date_naissance, lieu_naissance, nationalite, telephone, email')
        .eq('id', reservation.usager_id)
        .single();
      if (usager) {
        usagerData = {
          id: usager.id,
          nom: usager.nom,
          prenom: usager.prenom,
          dateNaissance: usager.date_naissance,
          lieuNaissance: usager.lieu_naissance,
          nationalite: usager.nationalite,
          telephone: usager.telephone,
          email: usager.email,
        };
        // Récupérer les individus liés
        const { data: individus } = await supabase
          .from('individus')
          .select('nom, prenom, relation, is_chef_famille')
          .eq('usager_id', reservation.usager_id);
        if (individus) {
          individusData = individus.map((i: any) => ({
            nom: i.nom,
            prenom: i.prenom,
            relation: i.relation,
            isChefFamille: i.is_chef_famille || false,
          }));
        }
      }
    }

    // Récupérer les détails de la chambre
    if (reservation.chambre_id) {
      const { data: room } = await supabase
        .from('rooms')
        .select('numero, type, prix_nuit, category_id')
        .eq('id', reservation.chambre_id)
        .single();
      if (room) {
        chambreData = {
          numero: room.numero || reservation.chambre,
          type: room.type || 'Standard',
          prix: room.prix_nuit || reservation.prix,
        };
      }
    }
    if (!chambreData) {
      chambreData = { numero: reservation.chambre, type: 'Standard', prix: reservation.prix };
    }

    return {
      reservation,
      hotel: hotel || undefined,
      operateur: operateur || undefined,
      chambre: chambreData,
      usagerData,
      individusData,
    };
  };

  // Génère un PDF avec le mapper centralisé et enregistre en DB
  const generateDocument = async (
    templateType: string,
    filenamePrefix: string,
    docName: string,
  ) => {
    const template = templates.find(t => t.type === templateType);
    if (!template) {
      alert(`Template "${templateType}" non trouvé`);
      return;
    }

    const enrichedData = await buildEnrichedData();
    const variables = ReservationToPDFMapper.mapReservationToVariables(enrichedData, template);

    // Ajouter des alias courants pour compatibilité avec les templates
    if (!variables['siret'] && variables['siret_etablissement']) {
      variables['siret'] = variables['siret_etablissement'];
    }
    if (!variables['total_ttc'] && variables['total']) {
      variables['total_ttc'] = variables['total'];
    }
    if (!variables['numero_chambre'] && reservation.chambre) {
      variables['numero_chambre'] = reservation.chambre;
    }

    await PDFGenerator.downloadPDF({
      template,
      variables,
      filename: `${filenamePrefix}_${reservation.id}_${reservation.usager}.pdf`,
    });

    await recordGeneratedDocument({
      templateId: template.id,
      nom: docName,
      type: templateType,
      variables,
    });
  };

  const handleConfirmReservation = async (res: Reservation) => {
    try {
      await generateDocument('bon_reservation', 'confirmation', `Bon de confirmation #${res.id}`);
      if (onUpdateReservation) {
        onUpdateReservation({ ...res, statut: 'CONFIRMEE' });
      }
    } catch (error) {
      console.error('Erreur confirmation:', error);
      alert('Erreur lors de la génération du PDF');
    }
  };

  const handleDownloadReservation = async () => {
    try {
      await generateDocument('bon_reservation', 'bon_reservation', `Bon de réservation #${reservation.id}`);
    } catch (error) {
      console.error('Erreur bon de réservation:', error);
      alert('Erreur lors de la génération du PDF. Veuillez réessayer.');
    }
  };

  const handleDownloadProlongation = async () => {
    try {
      await generateDocument('prolongation_reservation', 'prolongation', `Bon de prolongation #${reservation.id}`);
    } catch (error) {
      console.error('Erreur prolongation:', error);
      alert('Erreur lors de la génération du PDF. Veuillez réessayer.');
    }
  };

  const handleDownloadEndCare = async () => {
    try {
      await generateDocument('fin_prise_charge', 'fin_prise_charge', `Bon de fin de prise en charge #${reservation.id}`);
    } catch (error) {
      console.error('Erreur fin de prise en charge:', error);
      alert('Erreur lors de la génération du PDF. Veuillez réessayer.');
    }
  };

  const handleGenerateInvoice = async () => {
    try {
      await generateDocument('facture', 'facture', `Facture #${reservation.id}`);
    } catch (error) {
      console.error('Erreur lors de la génération de la facture:', error);
      alert('Erreur lors de la génération de la facture. Veuillez réessayer.');
    }
  };

  // Régénère un PDF à partir des variables sauvegardées en DB (preview ou download)
  const regenerateFromDoc = async (doc: typeof generatedDocs[0], mode: 'preview' | 'download') => {
    const template = templates.find(t => t.id === doc.template_id);
    if (!template) {
      // Fallback : chercher par type
      const fallback = templates.find(t => t.type === doc.type);
      if (!fallback) {
        alert('Template introuvable pour ce document');
        return;
      }
      return regenerateFromDoc({ ...doc, template_id: fallback.id }, mode);
    }

    setRegenerating(doc.id);
    try {
      const variables = (doc.variables_remplies || {}) as Record<string, string>;

      if (mode === 'preview') {
        const url = await PDFGenerator.previewPDF({ template, variables });
        setPreviewUrl(url);
        setPreviewDocName(doc.nom);
      } else {
        await PDFGenerator.downloadPDF({
          template,
          variables,
          filename: `${doc.nom.replace(/\s+/g, '_')}.pdf`,
        });
      }
    } catch (error) {
      console.error('Erreur régénération document:', error);
      alert('Erreur lors de la régénération du document.');
    } finally {
      setRegenerating(null);
    }
  };

  // Map un type de processus vers le type de document correspondant
  const PROCESSUS_TO_DOC_TYPE: Record<string, string> = {
    'Bon de confirmation': 'bon_reservation',
    'Bon de prolongation': 'prolongation_reservation',
    'Fin de prise en charge': 'fin_prise_charge',
  };

  // Prévisualise ou télécharge un document du processus (existant ou généré à la volée)
  const handleProcessusDocAction = async (etapeLabel: string, mode: 'preview' | 'download') => {
    const docType = PROCESSUS_TO_DOC_TYPE[etapeLabel];
    if (!docType) return;

    // Si un document existe déjà en DB, le régénérer depuis les variables sauvegardées
    const docs = getDocumentsByType(docType);
    if (docs.length > 0) {
      return regenerateFromDoc(docs[0], mode);
    }

    // Sinon, générer à la volée depuis les données actuelles
    const template = templates.find(t => t.type === docType);
    if (!template) {
      alert(`Template "${docType}" non trouvé`);
      return;
    }

    setRegenerating(-1); // indicateur de chargement générique
    try {
      const enrichedData = await buildEnrichedData();
      const variables = ReservationToPDFMapper.mapReservationToVariables(enrichedData, template);
      if (!variables['numero_chambre'] && reservation.chambre) {
        variables['numero_chambre'] = reservation.chambre;
      }

      if (mode === 'preview') {
        const url = await PDFGenerator.previewPDF({ template, variables });
        setPreviewUrl(url);
        setPreviewDocName(etapeLabel);
      } else {
        await PDFGenerator.downloadPDF({
          template,
          variables,
          filename: `${docType}_${reservation.id}_${reservation.usager}.pdf`,
        });
      }
    } catch (error) {
      console.error(`Erreur génération ${etapeLabel}:`, error);
      alert('Erreur lors de la génération du document.');
    } finally {
      setRegenerating(null);
    }
  };

  const closePreview = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setPreviewDocName('');
  };

  const handleDeleteReservation = () => {
    if (confirm('Êtes-vous sûr de vouloir supprimer cette réservation ?')) {
      onDeleteReservation?.(reservation.id);
      router.push('/reservations');
    }
  };

  function getEtapeActuelle(processus: ProcessusReservation) {
    if (!processus) return '';
    const { etapes } = processus;
    if (etapes.bonHebergement.statut !== 'valide') return "Bon d'hébergement";
    if (etapes.bonCommande.statut !== 'valide') return 'Bon de commande';
    if (etapes.facture.statut !== 'payee') return 'Facture';
    return 'Terminé';
  }

  function getProgression(processus: ProcessusReservation) {
    if (!processus) return 0;
    const { etapes } = processus;
    let done = 0;
    if (etapes.bonHebergement.statut === 'valide') done++;
    if (etapes.bonCommande.statut === 'valide') done++;
    if (etapes.facture.statut === 'payee') done++;
    return Math.round((done / 3) * 100);
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header compact */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3 min-w-0">
              <button
                onClick={() => router.back()}
                className="p-1.5 rounded-md hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div className="flex items-center gap-2.5 min-w-0 text-sm leading-5">
                <span className="text-base font-semibold text-gray-900 whitespace-nowrap leading-5">
                  #{reservation.id}
                </span>
                <span className="text-gray-300">|</span>
                <span className="text-gray-600 truncate">{reservation.usager}</span>
                <span className="text-gray-300 hidden sm:inline">·</span>
                <span className="text-gray-400 truncate hidden sm:inline">{reservation.hotel} — {reservation.chambre}</span>
                <Badge className={`flex items-center gap-1 text-xs shrink-0 ${getStatusColor(reservation.statut)}`}>
                  {getStatusIcon(reservation.statut)}
                  <span>{reservation.statut}</span>
                </Badge>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <Button onClick={handleEditReservation} variant="ghost" size="sm" className="text-gray-500 h-8 px-2.5">
                <Edit className="w-3.5 h-3.5 mr-1" />
                <span className="hidden md:inline">Modifier</span>
              </Button>
              {reservation.statut === 'pending' && onConfirmReservation && (
                <Button onClick={() => onConfirmReservation(reservation)} size="sm" className="bg-green-600 hover:bg-green-700 text-white h-8 px-2.5">
                  <CheckCircle className="w-3.5 h-3.5 mr-1" />
                  <span className="hidden md:inline">Confirmer</span>
                </Button>
              )}
              {(reservation.statut === 'confirmed' || reservation.statut === 'pending') && onChangeRoom && (
                <Button onClick={() => onChangeRoom(reservation)} variant="ghost" size="sm" className="text-purple-600 h-8 px-2.5">
                  <ArrowLeftRight className="w-3.5 h-3.5 mr-1" />
                  <span className="hidden md:inline">Chambre</span>
                </Button>
              )}
              {(reservation.statut === 'confirmed' || reservation.statut === 'pending') && onCancelReservation && (
                <Button onClick={() => onCancelReservation(reservation)} variant="ghost" size="sm" className="text-red-500 h-8 px-2.5">
                  <XCircle className="w-3.5 h-3.5 mr-1" />
                  <span className="hidden md:inline">Annuler</span>
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Colonne principale */}
          <div className="lg:col-span-2 space-y-6">
            {/* Réservation — vue compacte */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Calendar className="w-4 h-4" />
                  Détails de la réservation
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-x-6 gap-y-3 text-sm">
                  <div>
                    <p className="text-gray-500 text-xs">Usager</p>
                    <p className="font-semibold">{reservation.usager}</p>
                  </div>
                  <div>
                    <p className="text-gray-500 text-xs">Établissement</p>
                    <p className="font-semibold">{reservation.hotel}</p>
                  </div>
                  <div>
                    <p className="text-gray-500 text-xs">Chambre</p>
                    <p className="font-semibold">{reservation.chambre}</p>
                  </div>
                  <div>
                    <p className="text-gray-500 text-xs">Période</p>
                    <p className="font-semibold">
                      {new Date(reservation.dateArrivee).toLocaleDateString('fr-FR')} → {new Date(reservation.dateDepart).toLocaleDateString('fr-FR')}
                    </p>
                    <p className="text-xs text-gray-400">{reservation.duree} nuit(s)</p>
                  </div>
                  <div>
                    <p className="text-gray-500 text-xs">Prix</p>
                    <p className="font-semibold">{reservation.prix}€ / nuit</p>
                    <p className="text-xs text-gray-400">Total : {reservation.prix * reservation.duree}€</p>
                  </div>
                  <div>
                    <p className="text-gray-500 text-xs">Prescripteur</p>
                    <p className="font-semibold">{reservation.prescripteur}</p>
                  </div>
                </div>

                {/* Hôtel + Prescripteur — inline compact */}
                {(hotel || operateur) && (
                  <div className="border-t mt-4 pt-3 grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                    {hotel && (
                      <div>
                        <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-1.5">Établissement</p>
                        <div className="space-y-0.5 text-sm">
                          <p className="font-semibold">{hotel.nom}</p>
                          <p className="text-gray-600">{hotel.adresse}, {hotel.codePostal} {hotel.ville}</p>
                          <p className="text-gray-600">{hotel.telephone} · {hotel.email}</p>
                          {hotel.gestionnaire && <p className="text-gray-500 text-xs">Gestionnaire : {hotel.gestionnaire}</p>}
                        </div>
                      </div>
                    )}
                    {operateur && (
                      <div>
                        <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-1.5">Prescripteur</p>
                        <div className="space-y-0.5 text-sm">
                          <p className="font-semibold">{operateur.prenom} {operateur.nom} — {operateur.organisation}</p>
                          <p className="text-gray-600">{operateur.telephone} · {operateur.email}</p>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Documents générés + Prolongations — sous les détails */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Documents générés */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base flex items-center gap-2">
                    <FileCheck className="w-4 h-4" />
                    Documents générés
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {generatedDocs.length > 0 ? (
                    <div className="space-y-1.5">
                      {generatedDocs.map((doc) => (
                        <div
                          key={doc.id}
                          className="flex items-center justify-between p-2 bg-gray-50 rounded text-sm"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <FileCheck className="w-3.5 h-3.5 text-green-600 shrink-0" />
                            <span className="truncate text-gray-700">{doc.nom}</span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0 ml-2">
                            <button
                              onClick={() => regenerateFromDoc(doc, 'preview')}
                              disabled={regenerating === doc.id}
                              className="p-1.5 rounded hover:bg-blue-100 text-blue-600 transition-colors disabled:opacity-50"
                              title="Prévisualiser"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => regenerateFromDoc(doc, 'download')}
                              disabled={regenerating === doc.id}
                              className="p-1.5 rounded hover:bg-green-100 text-green-600 transition-colors disabled:opacity-50"
                              title="Télécharger"
                            >
                              <Download className="w-4 h-4" />
                            </button>
                            <span className="text-xs text-gray-400">
                              {new Date(doc.date_generation).toLocaleDateString('fr-FR')}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-gray-400 text-center py-2">
                      Aucun document généré
                    </p>
                  )}
                </CardContent>
              </Card>

              {/* Historique prolongations */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Plus className="w-4 h-4" />
                    Prolongations ({prolongations.length})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {prolongations.length > 0 ? (
                    <div className="space-y-1.5">
                      {prolongations.map((p) => (
                        <div key={p.id} className="flex items-center justify-between p-1.5 rounded bg-blue-50 text-xs">
                          <div>
                            <span className="font-medium">{new Date(p.date_debut).toLocaleDateString('fr-FR')} → {new Date(p.date_fin).toLocaleDateString('fr-FR')}</span>
                            <span className="text-gray-500 ml-1">({p.nuits}n)</span>
                            {p.changement_chambre && (
                              <span className="text-purple-600 ml-1">→ {p.chambre_numero}</span>
                            )}
                          </div>
                          <span className="font-semibold text-blue-700">{p.total}€</span>
                        </div>
                      ))}
                      <div className="flex justify-between pt-1 border-t text-xs font-semibold">
                        <span>Total prolongations</span>
                        <span>{prolongations.reduce((s, p) => s + p.total, 0).toFixed(2)}€</span>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-gray-400 text-center py-2">
                      Aucune prolongation
                    </p>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Facturation par périodes */}
            <div id="section-facturation">
              <ReservationFacturation
                reservation={reservation}
                operateur={operateur}
                onFactureCreated={() => refreshDocuments()}
              />
            </div>

            {/* Processus — compact */}
            {processus && (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center justify-between text-base">
                    <div className="flex items-center gap-2">
                      <FileCheck className="w-4 h-4" />
                      Processus
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-gray-500">{getProgression(processus)}%</span>
                      <div className="w-24 bg-gray-200 rounded-full h-1.5">
                        <div className="bg-blue-600 h-1.5 rounded-full" style={{ width: `${getProgression(processus)}%` }} />
                      </div>
                    </div>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {/* Étapes en lignes compactes */}
                    {[
                      { label: 'Bon de confirmation', statut: processus.etapes.bonHebergement.statut, num: processus.etapes.bonHebergement.numero, valid: 'valide' },
                      { label: 'Bon de prolongation', statut: processus.etapes.bonCommande.statut, num: processus.etapes.bonCommande.numero, montant: processus.etapes.bonCommande.montant, valid: 'valide' },
                      { label: 'Fin de prise en charge', statut: processus.etapes.facture.statut, num: processus.etapes.facture.numero, montant: processus.etapes.facture.montant, valid: 'payee' },
                    ].map((etape, i) => {
                      return (
                        <div key={i} className="flex items-center justify-between py-1.5 px-2 rounded hover:bg-gray-50 text-sm">
                          <div className="flex items-center gap-2">
                            {etape.statut === etape.valid ? (
                              <CheckCircle className="w-3.5 h-3.5 text-green-600" />
                            ) : (
                              <Clock className="w-3.5 h-3.5 text-gray-400" />
                            )}
                            <span className="font-medium">{etape.label}</span>
                            {etape.num && <span className="text-xs text-gray-400">{etape.num}</span>}
                          </div>
                          <div className="flex items-center gap-2">
                            {etape.montant && <span className="text-xs text-gray-500">{etape.montant}€</span>}
                            <button
                              onClick={() => handleProcessusDocAction(etape.label, 'preview')}
                              disabled={regenerating !== null}
                              className="p-1.5 rounded hover:bg-blue-100 text-blue-600 transition-colors disabled:opacity-50"
                              title="Prévisualiser"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleProcessusDocAction(etape.label, 'download')}
                              disabled={regenerating !== null}
                              className="p-1.5 rounded hover:bg-green-100 text-green-600 transition-colors disabled:opacity-50"
                              title="Télécharger"
                            >
                              <Download className="w-4 h-4" />
                            </button>
                            <Badge className={`text-xs ${
                              etape.statut === etape.valid ? 'bg-green-100 text-green-800' :
                              etape.statut === 'refuse' || etape.statut === 'impayee' ? 'bg-red-100 text-red-800' :
                              'bg-gray-100 text-gray-600'
                            }`}>
                              {etape.statut}
                            </Badge>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Bloc Actions & Documents */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <FileText className="w-4 h-4" />
                  Actions & Documents
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Boutons de génération */}
                <div className="space-y-2">
                  <Button
                    onClick={handleDownloadReservation}
                    size="sm"
                    className="w-full justify-start bg-blue-600 hover:bg-blue-700 text-white"
                  >
                    <FileDown className="w-4 h-4 mr-2" />
                    Bon de réservation
                  </Button>

                  {(reservation.statut === 'confirmed' || reservation.statut === 'pending' || reservation.statut === 'CONFIRMEE' || reservation.statut === 'EN_COURS') && (
                    <>
                      <Button
                        onClick={() => setIsProlongationModalOpen(true)}
                        size="sm"
                        className="w-full justify-start bg-indigo-600 hover:bg-indigo-700 text-white"
                      >
                        <Plus className="w-4 h-4 mr-2" />
                        Prolonger
                      </Button>

                      <Button
                        onClick={() => setIsEndCareModalOpen(true)}
                        size="sm"
                        className="w-full justify-start bg-amber-600 hover:bg-amber-700 text-white"
                      >
                        <CalendarX className="w-4 h-4 mr-2" />
                        Fin de prise en charge
                      </Button>
                    </>
                  )}

                  <Button
                    onClick={() => {
                      // Scroll vers la section Facturation
                      document.getElementById('section-facturation')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    size="sm"
                    className="w-full justify-start bg-green-600 hover:bg-green-700 text-white"
                  >
                    <Receipt className="w-4 h-4 mr-2" />
                    Facturation
                  </Button>
                </div>

              </CardContent>
            </Card>

            {/* Statistiques */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Statistiques</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-500">Durée du séjour</span>
                  <span className="font-semibold">{reservation.duree} nuits</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-500">Coût total</span>
                  <span className="font-semibold">{reservation.prix * reservation.duree}€</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-500">Prix moyen/nuit</span>
                  <span className="font-semibold">{reservation.prix}€</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* Modal prévisualisation PDF */}
      {previewUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white rounded-lg shadow-xl w-[90vw] h-[90vh] max-w-5xl flex flex-col">
            <div className="flex items-center justify-between px-4 py-3 border-b">
              <h3 className="font-semibold text-gray-900 truncate">{previewDocName}</h3>
              <div className="flex items-center gap-2">
                <a
                  href={previewUrl}
                  download={`${previewDocName.replace(/\s+/g, '_')}.pdf`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm bg-green-600 hover:bg-green-700 text-white rounded transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  Télécharger
                </a>
                <button
                  onClick={closePreview}
                  className="p-1.5 rounded hover:bg-gray-100 text-gray-500 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <iframe
              src={previewUrl}
              className="flex-1 w-full"
              title={`Prévisualisation - ${previewDocName}`}
            />
          </div>
        </div>
      )}

      {/* Modals */}
      <ProlongationModal
        isOpen={isProlongationModalOpen}
        onClose={() => setIsProlongationModalOpen(false)}
        onSubmit={handleProlongationSubmit}
        isLoading={false}
        reservation={reservation}
        hotels={hotel ? [hotel] : []}
        operateurs={operateur ? [operateur] : []}
        templates={templates}
      />

      <EndCareModal
        isOpen={isEndCareModalOpen}
        onClose={() => setIsEndCareModalOpen(false)}
        onSubmit={handleEndCareSubmit}
        isLoading={false}
        reservation={reservation}
        hotels={hotel ? [hotel] : []}
        operateurs={operateur ? [operateur] : []}
        templates={templates}
      />

    </div>
  );
} 
