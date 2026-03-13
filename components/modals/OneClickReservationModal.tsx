'use client';

import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  Upload, FileText, CheckCircle, AlertCircle, Search,
  Zap, X, Users, Check,
  Loader2, RefreshCw, Edit2, ClipboardList, Info, Building2,
  ZoomIn, ZoomOut, RotateCcw
} from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Textarea } from '../ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Alert, AlertDescription } from '../ui/alert';
import { Badge } from '../ui/badge';
import { supabase } from '@/lib/supabase';
import { reservationsApi, type SimpleReservationInsert } from '@/lib/api/reservations';
import { extractReservationDataFromDocument, type ExtractedReservationData } from '@/lib/services/ocrService';
import type { Hotel as HotelType, RoomCategory, Usager, Client } from '@/lib/supabase';
import type { AvailableRoom } from '../features/AvailabilityResults';
import { useNotifications } from '@/hooks/useNotifications';

type Step =
  | 'upload'
  | 'analyzing'
  | 'review'     // Données + prescripteur + chambres + client (tout en un)
  | 'creating'
  | 'success'
  | 'error';

interface EditableData {
  nom: string;
  prenom: string;
  dateEntree: string;
  dateSortie: string;
  nombrePersonnes: number;
  typeChambre: string;
  hotelId: number | null;
  referenceDossier: string;
  prescripteur: string;
  commentaire: string;
}

interface OneClickReservationModalProps {
  isOpen: boolean;
  onClose: () => void;
  hotels: HotelType[];
  categories: RoomCategory[];
  selectedHotelId?: number | null;
  onSuccess?: () => void;
}

export default function OneClickReservationModal({
  isOpen,
  onClose,
  hotels,
  categories,
  selectedHotelId,
  onSuccess,
}: OneClickReservationModalProps) {
  const { addNotification } = useNotifications();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Navigation
  const [step, setStep] = useState<Step>('upload');

  // Fichier
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [documentObjectUrl, setDocumentObjectUrl] = useState<string | null>(null);
  const [imageZoom, setImageZoom] = useState(1);
  const [isDragging, setIsDragging] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

  // OCR
  const [ocrConfidence, setOcrConfidence] = useState(0);
  const [editableData, setEditableData] = useState<EditableData | null>(null);
  const [isEditing, setIsEditing] = useState(false);

  // Recherche de disponibilité
  const [isSearchingRooms, setIsSearchingRooms] = useState(false);
  const [availableRooms, setAvailableRooms] = useState<AvailableRoom[]>([]);
  const [selectedRoom, setSelectedRoom] = useState<AvailableRoom | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [noRoomsFound, setNoRoomsFound] = useState(false);

  // Prescripteurs
  const [prescripteurs, setPrescripteurs] = useState<Client[]>([]);
  const [selectedPrescripteurId, setSelectedPrescripteurId] = useState<number | null>(null);
  const [prescripteurAutoMatched, setPrescripteurAutoMatched] = useState(false);
  const [prescripteurSearch, setPrescripteurSearch] = useState('');
  const [prescripteurDropdownOpen, setPrescripteurDropdownOpen] = useState(false);

  // Clients
  const [clients, setClients] = useState<Usager[]>([]);
  const [clientsLoading, setClientsLoading] = useState(false);
  const [selectedClientId, setSelectedClientId] = useState<number | null>(null);
  const [autoMatchedClient, setAutoMatchedClient] = useState<Usager | null>(null);

  // Demandes spéciales
  const [specialRequests, setSpecialRequests] = useState('');

  // Réservation
  const [creationError, setCreationError] = useState<string | null>(null);
  const [createdId, setCreatedId] = useState<number | null>(null);

  // Réinitialise quand le modal s'ouvre
  useEffect(() => {
    if (isOpen) resetAll();
  }, [isOpen]);

  // Entrée en step 'review' : charger prescripteurs + lancer recherche chambres
  useEffect(() => {
    if (step === 'review' && editableData) {
      // Pré-remplir les demandes spéciales et le champ prescripteur (une seule fois à l'entrée)
      const parts: string[] = [];
      if (editableData.referenceDossier) parts.push(`Réf: ${editableData.referenceDossier}`);
      if (editableData.commentaire) parts.push(editableData.commentaire);
      setSpecialRequests(parts.join(' | '));
      if (editableData.prescripteur) setPrescripteurSearch(editableData.prescripteur);

      // Charger prescripteurs
      if (prescripteurs.length === 0) {
        supabase
          .from('clients')
          .select('id, nom, raison_sociale, client_type, statut')
          .in('client_type', ['Entreprise', 'Association'])
          .eq('statut', 'actif')
          .order('nom')
          .then(({ data }) => { if (data) setPrescripteurs(data as unknown as Client[]); });
      }

      // Lancer la recherche — AbortController pour annuler en cas de double-invocation
      // (React 18 StrictMode appelle les effets deux fois en développement)
      const ctrl = new AbortController();
      runAvailabilitySearch(editableData, ctrl.signal);
      return () => ctrl.abort();
    }
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-match prescripteur dès que le texte OCR et la liste sont disponibles
  useEffect(() => {
    if (!editableData?.prescripteur || prescripteurs.length === 0 || selectedPrescripteurId !== null) return;
    const lower = editableData.prescripteur.toLowerCase();
    const match = prescripteurs.find(p => {
      const label = ((p as any).raison_sociale || (p as any).nom || '').toLowerCase();
      if (!label) return false;
      return label.includes(lower) || lower.includes(label) ||
        (label.includes('samu') && lower.includes('samu')) ||
        (label.includes('siao') && lower.includes('siao'));
    });
    if (match) {
      setSelectedPrescripteurId(match.id);
      setPrescripteurAutoMatched(true);
      setPrescripteurSearch((match as any).raison_sociale || (match as any).nom || '');
    }
  }, [editableData?.prescripteur, prescripteurs]); // eslint-disable-line react-hooks/exhaustive-deps

  const resetAll = () => {
    setStep('upload');
    setUploadedFile(null);
    if (documentObjectUrl) URL.revokeObjectURL(documentObjectUrl);
    setDocumentObjectUrl(null);
    setImageZoom(1);
    setIsDragging(false);
    setFileError(null);
    setOcrConfidence(0);
    setEditableData(null);
    setIsEditing(false);
    setIsSearchingRooms(false);
    setAvailableRooms([]);
    setSelectedRoom(null);
    setSearchError(null);
    setNoRoomsFound(false);
    setPrescripteurs([]);
    setSelectedPrescripteurId(null);
    setPrescripteurAutoMatched(false);
    setPrescripteurSearch('');
    setPrescripteurDropdownOpen(false);
    setClients([]);
    setSelectedClientId(null);
    setAutoMatchedClient(null);
    setSpecialRequests('');
    setCreationError(null);
    setCreatedId(null);
  };

  // ─── Gestion du fichier ────────────────────────────────────────────────────

  const handleFileSelect = useCallback(async (file: File) => {
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf'];
    if (!validTypes.includes(file.type)) {
      setFileError('Format non supporté. Utilisez PDF, JPG ou PNG.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setFileError('Fichier trop volumineux. Maximum 10 Mo.');
      return;
    }

    setUploadedFile(file);
    if (documentObjectUrl) URL.revokeObjectURL(documentObjectUrl);
    setDocumentObjectUrl(URL.createObjectURL(file));
    setFileError(null);
    setStep('analyzing');

    try {
      const result = await extractReservationDataFromDocument(file);
      if (!result.success || !result.data) {
        setFileError(result.error || 'Impossible d\'analyser le document.');
        setStep('upload');
        return;
      }

      const d = result.data;
      setOcrConfidence(d.confidence);

      // Résolution de l'hôtel : par nom extrait ou par sélection actuelle
      let resolvedHotelId: number | null = selectedHotelId || null;
      if (d.etablissementNom) {
        const match = hotels.find(h =>
          h.nom.toLowerCase().includes(d.etablissementNom!.toLowerCase())
        );
        if (match) resolvedHotelId = match.id;
      }

      setEditableData({
        nom: d.nom,
        prenom: d.prenom,
        dateEntree: d.dateEntree,
        dateSortie: d.dateSortie,
        nombrePersonnes: d.nombrePersonnes,
        typeChambre: d.typeChambre,
        hotelId: resolvedHotelId,
        referenceDossier: d.referenceDossier || '',
        prescripteur: d.prescripteur || '',
        commentaire: d.commentaire || '',
      });

      setStep('review');
    } catch {
      setFileError('Erreur inattendue lors de l\'analyse.');
      setStep('upload');
    }
  }, [hotels, selectedHotelId]);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };
  const handleDragLeave = () => setIsDragging(false);
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFileSelect(file);
  };

  // ─── Recherche de disponibilité ───────────────────────────────────────────

  const runAvailabilitySearch = async (data: EditableData, signal?: AbortSignal) => {
    setIsSearchingRooms(true);
    setSearchError(null);
    setNoRoomsFound(false);
    setAvailableRooms([]);
    setSelectedRoom(null);

    try {
      // Résolution de la catégorie par type de chambre
      const category = categories.find(c =>
        c.name.toLowerCase().includes(data.typeChambre.toLowerCase()) ||
        data.typeChambre.toLowerCase().includes(c.name.toLowerCase())
      );

      const { data: roomsData, error: roomsError } = await supabase
        .rpc('get_available_rooms_with_details', {
          p_date_debut: data.dateEntree,
          p_date_fin: data.dateSortie,
          p_hotel_id: data.hotelId || null,
          p_room_type: category?.name || null,
          p_capacity: null,
          p_characteristic: null,
          p_room_number: null,
          p_rental_mode: 'night',
        });

      // Si annulé (StrictMode double-invocation), on abandonne silencieusement
      if (signal?.aborted) return;

      if (roomsError) throw new Error(roomsError.message);

      const checkIn = new Date(data.dateEntree);
      const checkOut = new Date(data.dateSortie);
      const nights = Math.max(
        1,
        Math.ceil((checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60 * 24))
      );

      const available: AvailableRoom[] = (roomsData || [])
        .filter((r: any) => r.is_available === true)
        .map((r: any) => ({
          id: r.id,
          numero: r.numero,
          hotel_id: r.hotel_id,
          category_id: r.category_id,
          capacity: r.capacity,
          surface: r.surface,
          prix: r.prix,
          statut: r.statut,
          floor: r.floor,
          room_size: r.room_size,
          bed_type: r.bed_type,
          description: r.description,
          equipment_ids: r.equipment_ids || [],
          created_at: '',
          updated_at: '',
          last_cleaned: null,
          hotel: hotels.find(h => h.id === r.hotel_id),
          category: categories.find(c => c.id === r.category_id),
          equipmentDetails: [],
          isAvailable: true,
          nights,
          totalPrice: r.prix * nights,
        } as unknown as AvailableRoom));

      if (signal?.aborted) return;

      if (available.length === 0) {
        setNoRoomsFound(true);
      } else {
        setAvailableRooms(available);
        setSelectedRoom(available[0]);
        loadClients(data.nom, data.prenom);
      }
    } catch (err) {
      if (signal?.aborted) return;
      setSearchError(err instanceof Error ? err.message : 'Erreur lors de la recherche');
    } finally {
      if (!signal?.aborted) {
        setIsSearchingRooms(false);
      }
    }
  };

  const handleRetrySearch = () => {
    if (editableData) runAvailabilitySearch(editableData);
  };

  // ─── Clients ──────────────────────────────────────────────────────────────

  const loadClients = async (nom?: string, prenom?: string) => {
    setClientsLoading(true);
    try {
      const { data, error } = await supabase
        .from('usagers')
        .select('id, nom, prenom, statut, telephone, email')
        .eq('statut', 'actif')
        .order('nom');

      if (!error && data) {
        setClients(data as unknown as Usager[]);

        if (nom && prenom) {
          const match = data.find((u: any) =>
            u.nom?.toLowerCase() === nom.toLowerCase() &&
            u.prenom?.toLowerCase() === prenom.toLowerCase()
          );
          if (match) {
            setAutoMatchedClient(match as unknown as Usager);
            setSelectedClientId(match.id);
          }
        }
      }
    } catch {
      // Silent — l'utilisateur sélectionnera manuellement
    } finally {
      setClientsLoading(false);
    }
  };

  // ─── Création de la réservation ───────────────────────────────────────────

  const handleCreateReservation = async () => {
    if (!selectedRoom || !selectedClientId || !editableData) return;

    setStep('creating');

    try {
      const nights = selectedRoom.nights || 1;
      const selectedPrescripteur = prescripteurs.find(p => p.id === selectedPrescripteurId) as any;
      const reservationData: SimpleReservationInsert = {
        hotel_id: selectedRoom.hotel_id,
        chambre_id: selectedRoom.id,
        usager_id: selectedClientId,
        date_arrivee: editableData.dateEntree,
        date_depart: editableData.dateSortie,
        adults_count: editableData.nombrePersonnes,
        children_count: 0,
        room_rate: selectedRoom.prix,
        total_amount: selectedRoom.prix * nights,
        special_requests: specialRequests.trim() || undefined,
        statut: 'confirmed',
        prescripteur_name: selectedPrescripteur
          ? (selectedPrescripteur.raison_sociale || selectedPrescripteur.nom)
          : (editableData.prescripteur || undefined),
      };

      const response = await reservationsApi.createReservation(reservationData);

      if (response.success && response.data) {
        setCreatedId(response.data.id);
        setStep('success');
        addNotification('success', 'Réservation créée avec succès !');
      } else {
        setCreationError(response.error || 'Impossible de créer la réservation.');
        setStep('error');
      }
    } catch (err) {
      setCreationError(err instanceof Error ? err.message : 'Erreur inattendue.');
      setStep('error');
    }
  };

  if (!isOpen) return null;

  const selectedHotel = editableData?.hotelId
    ? hotels.find(h => h.id === editableData.hotelId)
    : null;

  const selectedClientObj = clients.find(c => c.id === selectedClientId);

  const canContinue =
    !isSearchingRooms &&
    !!selectedRoom &&
    !!selectedClientId &&
    !searchError;

  // ─── Rendu ────────────────────────────────────────────────────────────────

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50"
        onClick={() => step !== 'creating' && onClose()}
      />

      {/* Modal — élargi en étape review si un document est prévisualisable */}
      <div className={`relative bg-white rounded-xl shadow-2xl w-full max-h-[90vh] flex flex-col overflow-hidden transition-all duration-300 ${
        step === 'review' && documentObjectUrl ? 'max-w-5xl' : 'max-w-2xl'
      }`}>

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b bg-gradient-to-r from-blue-600 to-blue-700">
          <div className="flex items-center gap-2 text-white">
            <Zap className="h-5 w-5" />
            <h2 className="text-lg font-semibold">Réservation en un clic</h2>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            disabled={step === 'creating'}
            className="text-white hover:bg-white/20 h-8 w-8 p-0"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Progress indicator */}
        <StepIndicator step={step} />

        {/* Content */}
        <div className="flex-1 flex overflow-hidden">
        <div className={`${step === 'review' && documentObjectUrl ? 'w-1/2' : 'flex-1'} overflow-y-auto p-6 space-y-4`}>

          {/* ── UPLOAD ── */}
          {step === 'upload' && (
            <div className="space-y-4">
              <p className="text-sm text-gray-600">
                Importez un bon de prise en charge, un courrier prescripteur ou tout autre document.
                Le système extraira automatiquement les informations nécessaires à la réservation.
              </p>

              {fileError && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>{fileError}</AlertDescription>
                </Alert>
              )}

              {/* Bouton de test rapide — mode développement uniquement */}
              {process.env.NODE_ENV === 'development' && (
                <button
                  type="button"
                  onClick={() => {
                    const mockFile = new File(['test'], 'HEBER-202105-194-N.jpg', { type: 'image/jpeg' });
                    const resolvedHotelId = hotels.find(h =>
                      h.nom.toLowerCase().includes('relais bleus') ||
                      h.nom.toLowerCase().includes('relais')
                    )?.id ?? selectedHotelId ?? null;

                    const today = new Date();
                    const d1 = new Date(today); d1.setDate(today.getDate() + 60);
                    const d2 = new Date(today); d2.setDate(today.getDate() + 66);
                    const fmt = (d: Date) => d.toISOString().slice(0, 10);

                    setUploadedFile(mockFile);
                    if (documentObjectUrl) URL.revokeObjectURL(documentObjectUrl);
                    setDocumentObjectUrl('/test/HEBER-202105-194-N.jpg');
                    setImageZoom(1);
                    setFileError(null);
                    setOcrConfidence(82);
                    setEditableData({
                      nom: 'SOUMAHORO',
                      prenom: 'Massohona',
                      dateEntree: fmt(d1),
                      dateSortie: fmt(d2),
                      nombrePersonnes: 2,
                      typeChambre: '',
                      hotelId: resolvedHotelId,
                      referenceDossier: 'HEBER-202105-194-N',
                      prescripteur: 'SAMU SOCIAL PARIS',
                      commentaire: '6 nuits — Hôtel les Relais Bleus',
                    });
                    setStep('review');
                  }}
                  className="w-full text-xs text-indigo-600 border border-dashed border-indigo-300 rounded-lg py-2 hover:bg-indigo-50 transition-colors"
                >
                  ⚡ Test rapide (HEBER-202105-194-N — SOUMAHORO)
                </button>
              )}

              <div
                className={`border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-colors ${
                  isDragging
                    ? 'border-blue-500 bg-blue-50'
                    : 'border-gray-300 hover:border-blue-400 hover:bg-blue-50/50'
                }`}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="h-10 w-10 text-gray-400 mx-auto mb-3" />
                <p className="text-base font-medium text-gray-700">
                  Glissez votre document ici
                </p>
                <p className="text-sm text-gray-500 mt-1">
                  ou cliquez pour sélectionner un fichier
                </p>
                <p className="text-xs text-gray-400 mt-3">
                  PDF, JPG, PNG — Maximum 10 Mo
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={e => {
                    const file = e.target.files?.[0];
                    if (file) handleFileSelect(file);
                    e.target.value = '';
                  }}
                />
              </div>
            </div>
          )}

          {/* ── ANALYZING ── */}
          {step === 'analyzing' && (
            <div className="flex flex-col items-center justify-center py-12 space-y-4">
              <div className="w-16 h-16 rounded-full bg-blue-100 flex items-center justify-center">
                <Loader2 className="h-8 w-8 text-blue-600 animate-spin" />
              </div>
              <div className="text-center">
                <p className="text-base font-medium text-gray-800">Analyse du document en cours…</p>
                <p className="text-sm text-gray-500 mt-1">{uploadedFile?.name}</p>
              </div>
              <div className="flex items-center gap-2 text-xs text-gray-400">
                <FileText className="h-3.5 w-3.5" />
                Extraction des données de réservation
              </div>
            </div>
          )}

          {/* ── REVIEW — données + prescripteur + chambres + client ── */}
          {step === 'review' && editableData && (
            <div className="space-y-4">

              {/* Fichier + score OCR */}
              <div className="flex items-center justify-between bg-green-50 border border-green-200 rounded-lg px-4 py-3">
                <div className="flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-green-600 flex-shrink-0" />
                  <span className="text-sm font-medium text-green-800">{uploadedFile?.name}</span>
                </div>
                <Badge className="bg-green-100 text-green-800 border-green-300">
                  Fiabilité {ocrConfidence}%
                </Badge>
              </div>

              {/* ── 1. Données extraites ── */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <ClipboardList className="h-4 w-4 text-blue-600" />
                      Données extraites du document
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setIsEditing(!isEditing)}
                      className="h-7 px-2 text-xs"
                    >
                      <Edit2 className="h-3 w-3 mr-1" />
                      {isEditing ? 'Valider' : 'Modifier'}
                    </Button>
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-0">
                  {isEditing ? (
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label className="text-xs">Nom</Label>
                        <Input
                          value={editableData.nom}
                          onChange={e => setEditableData(d => d && ({ ...d, nom: e.target.value }))}
                          className="h-8 text-sm"
                        />
                      </div>
                      <div>
                        <Label className="text-xs">Prénom</Label>
                        <Input
                          value={editableData.prenom}
                          onChange={e => setEditableData(d => d && ({ ...d, prenom: e.target.value }))}
                          className="h-8 text-sm"
                        />
                      </div>
                      <div>
                        <Label className="text-xs">Arrivée</Label>
                        <Input
                          type="date"
                          value={editableData.dateEntree}
                          onChange={e => setEditableData(d => d && ({ ...d, dateEntree: e.target.value }))}
                          className="h-8 text-sm"
                        />
                      </div>
                      <div>
                        <Label className="text-xs">Départ</Label>
                        <Input
                          type="date"
                          value={editableData.dateSortie}
                          onChange={e => setEditableData(d => d && ({ ...d, dateSortie: e.target.value }))}
                          className="h-8 text-sm"
                        />
                      </div>
                      <div>
                        <Label className="text-xs">Personnes</Label>
                        <Input
                          type="number"
                          min="1"
                          value={editableData.nombrePersonnes}
                          onChange={e => setEditableData(d => d && ({ ...d, nombrePersonnes: parseInt(e.target.value) || 1 }))}
                          className="h-8 text-sm"
                        />
                      </div>
                      <div>
                        <Label className="text-xs">Type de chambre</Label>
                        <select
                          value={editableData.typeChambre}
                          onChange={e => setEditableData(d => d && ({ ...d, typeChambre: e.target.value }))}
                          className="w-full h-8 text-sm px-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        >
                          <option value="">— Toutes catégories —</option>
                          {categories.map(c => (
                            <option key={c.id} value={c.name}>{c.name}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <Label className="text-xs">Établissement</Label>
                        <select
                          value={editableData.hotelId || ''}
                          onChange={e => setEditableData(d => d && ({ ...d, hotelId: e.target.value ? Number(e.target.value) : null }))}
                          className="w-full h-8 text-sm px-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        >
                          <option value="">Tous les établissements</option>
                          {hotels.map(h => (
                            <option key={h.id} value={h.id}>{h.nom}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <Label className="text-xs">Référence dossier</Label>
                        <Input
                          value={editableData.referenceDossier}
                          onChange={e => setEditableData(d => d && ({ ...d, referenceDossier: e.target.value }))}
                          className="h-8 text-sm"
                        />
                      </div>
                      <div className="col-span-2 flex justify-end">
                        <Button
                          size="sm"
                          onClick={() => { setIsEditing(false); handleRetrySearch(); }}
                          className="h-7 text-xs bg-blue-600 hover:bg-blue-700"
                        >
                          <RefreshCw className="h-3 w-3 mr-1" />
                          Relancer la recherche
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
                      <DataRow label="Nom" value={`${editableData.nom} ${editableData.prenom}`} />
                      <DataRow
                        label="Arrivée"
                        value={editableData.dateEntree ? new Date(editableData.dateEntree + 'T12:00:00').toLocaleDateString('fr-FR') : '—'}
                      />
                      <DataRow
                        label="Départ"
                        value={editableData.dateSortie ? new Date(editableData.dateSortie + 'T12:00:00').toLocaleDateString('fr-FR') : '—'}
                      />
                      <DataRow label="Personnes" value={String(editableData.nombrePersonnes)} />
                      <DataRow label="Type chambre" value={editableData.typeChambre || 'Toutes'} />
                      <DataRow label="Établissement" value={selectedHotel?.nom || 'Tous'} />
                      {editableData.referenceDossier && (
                        <DataRow label="Réf. dossier" value={editableData.referenceDossier} />
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* ── 2. Prescripteur ── */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm flex items-center justify-between gap-1.5">
                    <span className="flex items-center gap-1.5">
                      <Building2 className="h-4 w-4 text-indigo-600" />
                      Prescripteur / Opérateur social
                    </span>
                    {prescripteurAutoMatched && selectedPrescripteurId && (
                      <span className="flex items-center gap-1 text-xs font-normal text-indigo-600 bg-indigo-50 border border-indigo-200 rounded-full px-2 py-0.5">
                        <CheckCircle className="h-3 w-3" />
                        Identifié depuis le document
                      </span>
                    )}
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-0">
                  {/* Combobox recherche prescripteur */}
                  <div className="relative">
                    <input
                      type="text"
                      value={prescripteurSearch}
                      onChange={e => {
                        setPrescripteurSearch(e.target.value);
                        setSelectedPrescripteurId(null);
                        setPrescripteurAutoMatched(false);
                        setPrescripteurDropdownOpen(true);
                      }}
                      onFocus={() => setPrescripteurDropdownOpen(true)}
                      onBlur={() => setTimeout(() => setPrescripteurDropdownOpen(false), 150)}
                      placeholder="Rechercher un prescripteur…"
                      className={`w-full px-3 py-2 border rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                        selectedPrescripteurId
                          ? 'border-indigo-400 bg-indigo-50/50'
                          : 'border-gray-300'
                      }`}
                    />
                    {prescripteurDropdownOpen && prescripteurs.length > 0 && (() => {
                      const q = prescripteurSearch.toLowerCase();
                      const filtered = q
                        ? prescripteurs.filter(p => {
                            const label = ((p as any).raison_sociale || (p as any).nom || '').toLowerCase();
                            return label.includes(q);
                          })
                        : prescripteurs;
                      return filtered.length > 0 ? (
                        <div className="absolute z-20 w-full mt-1 bg-white border border-gray-200 rounded-md shadow-lg max-h-44 overflow-y-auto">
                          {filtered.map(p => {
                            const label = (p as any).raison_sociale || (p as any).nom || '';
                            return (
                              <div
                                key={p.id}
                                onMouseDown={() => {
                                  setSelectedPrescripteurId(p.id);
                                  setPrescripteurSearch(label);
                                  setPrescripteurAutoMatched(false);
                                  setPrescripteurDropdownOpen(false);
                                }}
                                className={`px-3 py-2 text-sm cursor-pointer hover:bg-indigo-50 ${
                                  selectedPrescripteurId === p.id ? 'bg-indigo-50 font-medium text-indigo-800' : 'text-gray-800'
                                }`}
                              >
                                {label}
                              </div>
                            );
                          })}
                        </div>
                      ) : null;
                    })()}
                  </div>
                  {selectedPrescripteurId && (
                    <p className="mt-1.5 text-xs text-indigo-600 flex items-center gap-1">
                      <Check className="h-3 w-3" />
                      Prescripteur sélectionné
                    </p>
                  )}
                </CardContent>
              </Card>

              {/* ── 3. Chambres disponibles ── */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Search className="h-4 w-4 text-blue-600" />
                      Chambres disponibles
                    </span>
                    {!isSearchingRooms && (
                      <Button variant="ghost" size="sm" onClick={handleRetrySearch} className="h-7 px-2 text-xs">
                        <RefreshCw className="h-3 w-3 mr-1" />
                        Actualiser
                      </Button>
                    )}
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-0">
                  {isSearchingRooms && (
                    <div className="flex items-center gap-3 py-4 text-gray-600">
                      <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
                      <span className="text-sm">Recherche des disponibilités en cours…</span>
                    </div>
                  )}

                  {!isSearchingRooms && searchError && (
                    <Alert variant="destructive" className="mb-3">
                      <AlertCircle className="h-4 w-4" />
                      <AlertDescription className="flex items-center justify-between">
                        <span>{searchError}</span>
                        <Button variant="outline" size="sm" onClick={handleRetrySearch} className="ml-3 h-7">
                          <RefreshCw className="h-3 w-3 mr-1" />
                          Réessayer
                        </Button>
                      </AlertDescription>
                    </Alert>
                  )}

                  {!isSearchingRooms && noRoomsFound && (
                    <div className="space-y-3">
                      <Alert>
                        <AlertCircle className="h-4 w-4" />
                        <AlertDescription>
                          Aucune chambre disponible pour ces critères.
                        </AlertDescription>
                      </Alert>
                      <p className="text-xs text-gray-500">
                        Modifiez les dates ou la catégorie via le bouton "Modifier" ci-dessus, puis relancez la recherche.
                      </p>
                    </div>
                  )}

                  {!isSearchingRooms && availableRooms.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs text-gray-500 mb-2">
                        {availableRooms.length} chambre{availableRooms.length > 1 ? 's' : ''} disponible{availableRooms.length > 1 ? 's' : ''} — sélectionnez la chambre souhaitée&nbsp;:
                      </p>
                      <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                        {availableRooms.map(room => (
                          <RoomCard
                            key={room.id}
                            room={room}
                            selected={selectedRoom?.id === room.id}
                            onClick={() => setSelectedRoom(room)}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* ── 4. Usager / Client ── */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm flex items-center gap-1.5">
                    <Users className="h-4 w-4 text-purple-600" />
                    Usager / Client
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-0 space-y-3">
                  {/* Usager identifié dans le document */}
                  <div className="bg-purple-50 border border-purple-200 rounded-lg px-3 py-2 flex items-center gap-2">
                    <FileText className="h-4 w-4 text-purple-500 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs text-purple-600 font-medium mb-0.5">Usager du document</p>
                      <p className="text-sm font-semibold text-purple-900 truncate">
                        {editableData.nom} {editableData.prenom}
                      </p>
                    </div>
                    {autoMatchedClient ? (
                      <CheckCircle className="h-4 w-4 text-green-500 flex-shrink-0" />
                    ) : (
                      <AlertCircle className="h-4 w-4 text-amber-400 flex-shrink-0" />
                    )}
                  </div>

                  {autoMatchedClient && (
                    <Alert className="bg-green-50 border-green-200 py-2">
                      <CheckCircle className="h-4 w-4 text-green-600" />
                      <AlertDescription className="text-green-800 text-sm">
                        Correspondance trouvée : <strong>{autoMatchedClient.nom} {autoMatchedClient.prenom}</strong>
                      </AlertDescription>
                    </Alert>
                  )}

                  {!autoMatchedClient && clients.length > 0 && (
                    <Alert className="bg-amber-50 border-amber-200 py-2">
                      <Info className="h-4 w-4 text-amber-600" />
                      <AlertDescription className="text-amber-800 text-sm">
                        Aucune correspondance exacte — sélectionnez le client le plus proche.
                      </AlertDescription>
                    </Alert>
                  )}

                  {clientsLoading ? (
                    <div className="flex items-center gap-2 text-sm text-gray-500">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Chargement des clients…
                    </div>
                  ) : clients.length > 0 ? (
                    <div>
                      <Label htmlFor="client-select" className="text-xs">
                        Client *
                      </Label>
                      <select
                        id="client-select"
                        value={selectedClientId || ''}
                        onChange={e => setSelectedClientId(e.target.value ? Number(e.target.value) : null)}
                        className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        <option value="">— Sélectionnez un client —</option>
                        {clients.map(c => (
                          <option key={c.id} value={c.id}>
                            {c.nom} {c.prenom}
                          </option>
                        ))}
                      </select>
                      {selectedClientObj && (
                        <div className="mt-2 bg-gray-50 rounded-lg p-2 border text-sm grid grid-cols-2 gap-2">
                          <DataRow label="Email" value={selectedClientObj.email || '—'} />
                          <DataRow label="Tél." value={selectedClientObj.telephone || '—'} />
                        </div>
                      )}
                    </div>
                  ) : !isSearchingRooms && availableRooms.length === 0 ? null : (
                    <p className="text-xs text-gray-400 italic">
                      La liste des clients apparaîtra après la sélection d'une chambre.
                    </p>
                  )}
                </CardContent>
              </Card>

              {/* ── 5. Demandes spéciales ── */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm flex items-center gap-1.5">
                    <ClipboardList className="h-4 w-4 text-orange-600" />
                    Demandes spéciales
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-0">
                  <Textarea
                    value={specialRequests}
                    onChange={e => setSpecialRequests(e.target.value)}
                    placeholder="Notes, référence dossier, besoins particuliers…"
                    rows={2}
                    className="text-sm"
                  />
                </CardContent>
              </Card>

              {/* Récapitulatif chambre sélectionnée */}
              {selectedRoom && (
                <div className="bg-blue-50 border border-blue-200 rounded-lg px-4 py-3">
                  <p className="text-xs text-blue-600 font-medium mb-1">Chambre sélectionnée</p>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-semibold text-blue-900">
                        N° {selectedRoom.numero}
                        {selectedRoom.hotel && <span className="font-normal text-blue-700"> — {selectedRoom.hotel.nom}</span>}
                      </p>
                      <p className="text-xs text-blue-600">
                        {selectedRoom.category?.name || 'Sans catégorie'}
                        {' · '}{selectedRoom.nights} nuit{(selectedRoom.nights || 0) > 1 ? 's' : ''}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-bold text-blue-800">{selectedRoom.totalPrice} €</p>
                      <p className="text-xs text-blue-500">{selectedRoom.prix} € / nuit</p>
                    </div>
                  </div>
                </div>
              )}

            </div>
          )}

          {/* ── CREATING ── */}
          {step === 'creating' && (
            <div className="flex flex-col items-center justify-center py-12 space-y-4">
              <div className="w-16 h-16 rounded-full bg-blue-100 flex items-center justify-center">
                <Loader2 className="h-8 w-8 text-blue-600 animate-spin" />
              </div>
              <div className="text-center">
                <p className="text-base font-medium text-gray-800">Création de la réservation…</p>
                <p className="text-sm text-gray-500 mt-1">Veuillez patienter</p>
              </div>
            </div>
          )}

          {/* ── SUCCESS ── */}
          {step === 'success' && (
            <div className="flex flex-col items-center justify-center py-10 space-y-4 text-center">
              <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center">
                <CheckCircle className="h-8 w-8 text-green-600" />
              </div>
              <div>
                <p className="text-lg font-semibold text-gray-900">Réservation créée !</p>
                {createdId && (
                  <p className="text-sm text-gray-500 mt-1">Identifiant : #{createdId}</p>
                )}
                {editableData && selectedRoom && (
                  <div className="mt-4 text-sm text-gray-700 bg-gray-50 rounded-lg p-4 text-left space-y-1 border">
                    <p><span className="font-medium">Usager :</span> {editableData.nom} {editableData.prenom}</p>
                    <p><span className="font-medium">Chambre :</span> N° {selectedRoom.numero} — {selectedRoom.hotel?.nom}</p>
                    <p>
                      <span className="font-medium">Séjour :</span>{' '}
                      {new Date(editableData.dateEntree + 'T12:00:00').toLocaleDateString('fr-FR')} →{' '}
                      {new Date(editableData.dateSortie + 'T12:00:00').toLocaleDateString('fr-FR')}
                    </p>
                    <p><span className="font-medium">Total :</span> {selectedRoom.totalPrice} €</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ── ERROR ── */}
          {step === 'error' && (
            <div className="flex flex-col items-center justify-center py-10 space-y-4 text-center">
              <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center">
                <AlertCircle className="h-8 w-8 text-red-600" />
              </div>
              <div>
                <p className="text-base font-semibold text-gray-900">Une erreur s'est produite</p>
                {creationError && (
                  <p className="text-sm text-gray-600 mt-2 max-w-sm">{creationError}</p>
                )}
              </div>
              <Button
                variant="outline"
                onClick={() => setStep('review')}
              >
                <RefreshCw className="h-4 w-4 mr-2" />
                Réessayer
              </Button>
            </div>
          )}

        </div>{/* fin panneau gauche */}

          {/* ── Panneau droit : aperçu du document original ── */}
          {step === 'review' && documentObjectUrl && (
            <div className="w-1/2 border-l bg-gray-50 flex flex-col">
              {/* En-tête */}
              <div className="px-4 py-3 border-b bg-white flex items-center gap-2">
                <FileText className="h-4 w-4 text-gray-400 flex-shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-gray-500 font-medium">Document original</p>
                  <p className="text-sm font-semibold text-gray-800 truncate">{uploadedFile?.name}</p>
                </div>
                {/* Contrôles zoom */}
                <div className="flex items-center gap-1 flex-shrink-0">
                  <button
                    onClick={() => setImageZoom(z => Math.max(0.5, z - 0.25))}
                    className="p-1 rounded hover:bg-gray-100 text-gray-500 hover:text-gray-800"
                    title="Dézoomer"
                  >
                    <ZoomOut className="h-4 w-4" />
                  </button>
                  <span className="text-xs text-gray-500 w-10 text-center select-none">
                    {Math.round(imageZoom * 100)}%
                  </span>
                  <button
                    onClick={() => setImageZoom(z => Math.min(4, z + 0.25))}
                    className="p-1 rounded hover:bg-gray-100 text-gray-500 hover:text-gray-800"
                    title="Zoomer"
                  >
                    <ZoomIn className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => setImageZoom(1)}
                    className="p-1 rounded hover:bg-gray-100 text-gray-500 hover:text-gray-800"
                    title="Réinitialiser le zoom"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              {/* Aperçu */}
              <div className="flex-1 overflow-auto p-2">
                <div style={{ width: `${imageZoom * 100}%`, minWidth: '100%' }}>
                  {uploadedFile?.type === 'application/pdf' ? (
                    <embed
                      src={documentObjectUrl}
                      type="application/pdf"
                      className="w-full rounded"
                      style={{ minHeight: '560px' }}
                    />
                  ) : (
                    <img
                      src={documentObjectUrl}
                      alt={uploadedFile?.name}
                      className="w-full rounded shadow-sm"
                      onError={e => {
                        const el = e.currentTarget.parentElement;
                        if (el) el.innerHTML = '<p class="text-xs text-gray-400 italic m-auto">Aperçu non disponible</p>';
                      }}
                    />
                  )}
                </div>
              </div>
            </div>
          )}

        </div>{/* fin flex content */}

        {/* Footer */}
        <div className="border-t px-6 py-4 flex justify-between items-center bg-gray-50">
          {/* Bouton gauche */}
          <div>
            {step === 'review' && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setStep('upload')}
              >
                Changer de document
              </Button>
            )}
          </div>

          {/* Bouton droit */}
          <div>
            {(step === 'upload' || step === 'error') && (
              <Button variant="outline" onClick={onClose}>
                Annuler
              </Button>
            )}

            {step === 'review' && (
              <Button
                onClick={handleCreateReservation}
                disabled={!canContinue}
                className="bg-blue-600 hover:bg-blue-700"
              >
                <Zap className="h-4 w-4 mr-2" />
                Continuer
              </Button>
            )}

            {step === 'success' && (
              <Button onClick={() => { onSuccess?.(); onClose(); }} className="bg-green-600 hover:bg-green-700">
                Fermer
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Sous-composants ──────────────────────────────────────────────────────────

function StepIndicator({ step }: { step: Step }) {
  const steps: { key: Step[]; label: string }[] = [
    { key: ['upload', 'analyzing'], label: 'Document' },
    { key: ['review'], label: 'Préparation' },
    { key: ['creating', 'success', 'error'], label: 'Résultat' },
  ];

  const currentIndex = steps.findIndex(s => s.key.includes(step));

  return (
    <div className="flex items-center px-6 py-2 border-b bg-gray-50">
      {steps.map((s, i) => (
        <React.Fragment key={i}>
          <div className="flex items-center gap-1.5">
            <div
              className={`h-5 w-5 rounded-full text-xs flex items-center justify-center font-medium ${
                i < currentIndex
                  ? 'bg-blue-600 text-white'
                  : i === currentIndex
                    ? 'bg-blue-100 text-blue-700 border-2 border-blue-600'
                    : 'bg-gray-200 text-gray-400'
              }`}
            >
              {i < currentIndex ? <Check className="h-3 w-3" /> : i + 1}
            </div>
            <span
              className={`text-xs font-medium hidden sm:block ${
                i === currentIndex ? 'text-blue-700' : i < currentIndex ? 'text-gray-500' : 'text-gray-400'
              }`}
            >
              {s.label}
            </span>
          </div>
          {i < steps.length - 1 && (
            <div className={`flex-1 h-px mx-2 ${i < currentIndex ? 'bg-blue-300' : 'bg-gray-200'}`} />
          )}
        </React.Fragment>
      ))}
    </div>
  );
}

function DataRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <span className="text-gray-500">{label} : </span>
      <span className="font-medium text-gray-900">{value || '—'}</span>
    </div>
  );
}

function RoomCard({
  room,
  selected,
  onClick,
}: {
  room: AvailableRoom;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <div
      onClick={onClick}
      className={`border rounded-lg p-3 cursor-pointer transition-all ${
        selected
          ? 'border-blue-500 bg-blue-50 ring-1 ring-blue-500'
          : 'border-gray-200 hover:border-blue-300 hover:bg-blue-50/40'
      }`}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {selected && <Check className="h-4 w-4 text-blue-600 flex-shrink-0" />}
          <div>
            <p className="text-sm font-medium text-gray-900">
              Chambre N° {room.numero}
              {room.hotel && <span className="text-gray-500 font-normal"> — {room.hotel.nom}</span>}
            </p>
            <p className="text-xs text-gray-500">
              {room.category?.name || 'Sans catégorie'}
              {room.category?.capacity && ` · ${room.category.capacity} pers.`}
              {room.category?.surface && ` · ${room.category.surface} m²`}
            </p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-sm font-semibold text-gray-900">{room.prix} € / nuit</p>
          <p className="text-xs text-blue-600 font-medium">{room.totalPrice} € total</p>
        </div>
      </div>
    </div>
  );
}
