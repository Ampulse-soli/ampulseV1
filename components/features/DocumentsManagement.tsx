"use client";

import { useState, useEffect, useRef } from 'react';
import { DocumentTemplate, DocumentVariable, DocumentType, CompanyConfig } from '../../types';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Badge } from '../ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import { Textarea } from '../ui/textarea';
import {
  FileText,
  Plus,
  Edit,
  Eye,
  Download,
  Copy,
  Trash2,
  Save,
  X,
  CheckCircle,
  XCircle,
  FileType,
  Calendar,
  DollarSign,
  FileDown,
  Building2,
  Phone,
  Mail,
  MapPin,
  CreditCard,
  Palette,
  Info,
  Upload,
  Image,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  RefreshCw
} from 'lucide-react';
import PDFPreviewModal from '../modals/PDFPreviewModal';
import {
  validateRequiredVariables,
  getVariableExamples,
  COMPANY_CONFIG_STORAGE_KEY,
  COMPANY_AUTO_VAR_NAMES,
  PLATFORM_BUSINESS_VAR_NAMES,
  loadCompanyConfig,
  companyConfigToVariables
} from '../../utils/pdfGenerator';
import { getModernTemplate, TEMPLATE_SECTIONS, getSectionHidingScript, applyTemplateCustomizations, getTemplateDefaultColor } from '../../utils/modernTemplates';

const DEFAULT_COMPANY_CONFIG: CompanyConfig = {
  nom: '',
  raisonSociale: '',
  adresse: '',
  codePostal: '',
  ville: '',
  telephone: '',
  email: '',
  siteWeb: '',
  siret: '',
  siren: '',
  tvaIntracommunautaire: '',
  iban: '',
  bic: '',
  logo: '',
  mentionsLegales: '',
  conditionsPaiement: 'Virement bancaire',
  delaiPaiement: '30 jours',
  piedDePage: '',
  texteLibre: '',
  couleurPrincipale: '#f97316',
};

interface DocumentsManagementProps {
  templates: DocumentTemplate[];
  onTemplateCreate: (template: Omit<DocumentTemplate, 'id'>) => void;
  onTemplateUpdate: (id: number, updates: Partial<DocumentTemplate>) => void;
  onTemplateDelete: (id: number) => void;
  onTemplateDuplicate: (id: number) => void;
}

export default function DocumentsManagement({
  templates,
  onTemplateCreate,
  onTemplateUpdate,
  onTemplateDelete,
  onTemplateDuplicate
}: DocumentsManagementProps) {
  const [activeTab, setActiveTab] = useState('list');
  const [selectedTemplate, setSelectedTemplate] = useState<DocumentTemplate | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [filterType, setFilterType] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [editingTemplate, setEditingTemplate] = useState<Partial<DocumentTemplate>>({});
  const [previewTemplate, setPreviewTemplate] = useState<DocumentTemplate | null>(null);
  const [isPDFModalOpen, setIsPDFModalOpen] = useState(false);
  const [pdfVariables, setPdfVariables] = useState<Record<string, string>>({});
  const [pdfTemplate, setPdfTemplate] = useState<DocumentTemplate | null>(null);
  const [companyConfig, setCompanyConfig] = useState<CompanyConfig>(DEFAULT_COMPANY_CONFIG);
  const [companyConfigSaved, setCompanyConfigSaved] = useState(false);
  const [configPreviewType, setConfigPreviewType] = useState<string>('facture');
  const [configPreviewOpen, setConfigPreviewOpen] = useState(false);
  const [hiddenSections, setHiddenSections] = useState<string[]>([]);
  const configSavedTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(COMPANY_CONFIG_STORAGE_KEY);
      if (stored) setCompanyConfig(JSON.parse(stored));
    } catch {}
    return () => {
      if (configSavedTimeoutRef.current) clearTimeout(configSavedTimeoutRef.current);
    };
  }, []);

  const handleCompanyConfigSave = () => {
    try {
      localStorage.setItem(COMPANY_CONFIG_STORAGE_KEY, JSON.stringify(companyConfig));
      setCompanyConfigSaved(true);
      if (configSavedTimeoutRef.current) clearTimeout(configSavedTimeoutRef.current);
      configSavedTimeoutRef.current = setTimeout(() => setCompanyConfigSaved(false), 3000);
    } catch {}
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 500 * 1024) return; // Max 500KB
    const reader = new FileReader();
    reader.onload = (ev) => {
      const result = ev.target?.result as string;
      if (result) setCompanyConfig(p => ({ ...p, logo: result }));
    };
    reader.readAsDataURL(file);
  };

  const getConfigCompleteness = () => {
    const fields = [
      { key: 'nom', label: 'Nom', weight: 2 },
      { key: 'adresse', label: 'Adresse', weight: 2 },
      { key: 'codePostal', label: 'Code postal', weight: 1 },
      { key: 'ville', label: 'Ville', weight: 1 },
      { key: 'telephone', label: 'Téléphone', weight: 2 },
      { key: 'email', label: 'Email', weight: 2 },
      { key: 'siret', label: 'SIRET', weight: 1 },
      { key: 'iban', label: 'IBAN', weight: 1 },
      { key: 'bic', label: 'BIC', weight: 1 },
      { key: 'mentionsLegales', label: 'Mentions légales', weight: 1 },
      { key: 'conditionsPaiement', label: 'Conditions de paiement', weight: 1 },
      { key: 'piedDePage', label: 'Pied de page', weight: 1 },
    ];
    const totalWeight = fields.reduce((s, f) => s + f.weight, 0);
    let filledWeight = 0;
    const missing: string[] = [];
    fields.forEach(f => {
      const val = (companyConfig as unknown as Record<string, unknown>)[f.key];
      if (val && typeof val === 'string' && val.trim()) {
        filledWeight += f.weight;
      } else {
        missing.push(f.label);
      }
    });
    return { percent: Math.round((filledWeight / totalWeight) * 100), missing };
  };

  const renderModernPreview = (type: string) => {
    const tpl = getModernTemplate(type);
    if (!tpl) return null;
    const cfgVars = companyConfigToVariables(companyConfig);
    // Exemples métier pour rendu démonstratif
    const demoVars: Record<string, string> = {
      ...cfgVars,
      numero_reservation: '2026-0042',
      numero_facture: 'FAC-2026-000042',
      date_generation: new Date().toLocaleDateString('fr-FR'),
      date_facture: new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }),
      date_echeance: new Date(Date.now() + 30 * 86400000).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }),
      reference_client: '2026-0042',
      periode_facturation: new Date().toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }),
      date_arrivee: '20/03/2026',
      date_depart: '27/03/2026',
      nombre_nuits: '7',
      prix_nuit: '45.00',
      total: '315.00',
      sous_total_ht: '315.00',
      taux_tva: '0',
      montant_tva: '0.00',
      total_ttc: '315.00',
      total_ht: '315.00',
      prise_charge: '315.00',
      reste_charge: '0.00',
      total_facture: '315.00',
      total_prise_charge: '315.00',
      montant_regle: '0.00',
      solde_restant: '0.00',
      nom_beneficiaire: 'Dupont',
      prenom_beneficiaire: 'Marie',
      date_naissance: '15/06/1985',
      nationalite: 'Française',
      telephone_beneficiaire: '06 12 34 56 78',
      email_beneficiaire: 'marie.dupont@email.fr',
      nom_prescripteur: 'Jean Martin',
      organisme_prescripteur: 'Croix-Rouge',
      telephone_prescripteur: '01 98 76 54 32',
      email_prescripteur: 'contact@croix-rouge.fr',
      adresse_prescripteur: '10 rue de la Solidarité, 75012 Paris',
      nom_destinataire: 'Croix-Rouge',
      service_destinataire: 'Croix-Rouge',
      adresse_destinataire: '10 rue de la Solidarité, 75012 Paris',
      email_destinataire: 'contact@croix-rouge.fr',
      numero_marche: 'MRC-2026-001',
      tva_destinataire: 'FR12345678901',
      numero_chambre: '204',
      type_chambre: 'Double',
      prix_chambre: '45.00',
      chef_famille: 'Marie Dupont',
      occupant_1: 'DIABY Matrou',
      occupant_2: 'DIABY Almamy',
      occupant_3: '',
      nombre_personnes: '2',
      date_debut: '01/02/2026',
      date_fin: '28/02/2026',
      numero_prolongation: 'PROL-2026-042',
      numero_fin_charge: 'FIN-2026-042',
      montant_supplementaire: '315.00',
      cout_prestation: '315.00',
      conditions_particulieres: 'Accompagnement social obligatoire',
      adresse_beneficiaire: '15 rue des Fleurs, 75010 Paris',
      tva: '0.00',
      total_ht_prestation: '315.00',
      date_limite_liberation: '28/02/2026 avant 12h00',
      description_prestation: 'Hébergement — Famille Dupont',
      periode_prestation: `20/03/2026 au 27/03/2026`,
      nombre_nuits_prestation: '7',
      prix_unitaire_prestation: '45.00',
      total_prestation: '315.00',
      date_fin_prise_charge: '27 mars 2026',
      duree_totale: '7 nuits',
      motif_fin_charge: 'Fin de convention',
      observations: '',
      informations_complementaires: '',
      numero_bon_initial: 'BON-2026-042',
      ancienne_date_depart: '20/03/2026',
      nouvelle_date_depart: '27/03/2026',
      nuits_supplementaires: '7',
      total_supplement: '315.00',
      supplement_prise_charge: '315.00',
      supplement_reste_charge: '0.00',
      motif_prolongation: 'Prolongation du séjour',
      conditions_paiement: cfgVars.conditions_paiement || 'Virement bancaire',
    };
    let html = tpl;
    Object.entries(demoVars).forEach(([k, v]) => {
      html = html.replace(new RegExp(`\\{\\{${k}\\}\\}`, 'g'), v || '');
    });
    // Clean remaining placeholders
    html = html.replace(/\{\{[^}]+\}\}/g, '<span style="color:#ccc;font-style:italic">—</span>');
    return html;
  };

  const renderModernPreviewWithSections = (
    type: string,
    sections: string[],
    couleur?: string,
    afficherLogo?: boolean
  ) => {
    let html = renderModernPreview(type);
    if (!html) return null;
    html = applyTemplateCustomizations(html, type, {
      couleur,
      logo: companyConfig.logo,
      afficherLogo,
    });
    const script = getSectionHidingScript(sections);
    if (script) {
      html = html.replace('</body>', `${script}\n</body>`);
    }
    return html;
  };

  const toggleSection = (sectionId: string) => {
    setHiddenSections(prev => {
      const next = prev.includes(sectionId)
        ? prev.filter(id => id !== sectionId)
        : [...prev, sectionId];
      setEditingTemplate(p => ({ ...p, hiddenSections: next }));
      return next;
    });
  };

  const filteredTemplates = templates.filter(template => {
    if (filterType !== 'all' && template.type !== filterType) return false;
    if (filterStatus !== 'all' && template.statut !== filterStatus) return false;
    return true;
  });

  const getTypeIcon = (type: DocumentType) => {
    switch (type) {
      case 'facture': return <DollarSign className="w-4 h-4" />;
      case 'bon_reservation': return <FileText className="w-4 h-4" />;
      case 'prolongation_reservation': return <Calendar className="w-4 h-4" />;
      case 'fin_prise_charge': return <XCircle className="w-4 h-4" />;
      default: return <FileText className="w-4 h-4" />;
    }
  };

  const getTypeLabel = (type: DocumentType) => {
    switch (type) {
      case 'facture': return 'Facture';
      case 'bon_reservation': return 'Bon de réservation';
      case 'prolongation_reservation': return 'Prolongation';
      case 'fin_prise_charge': return 'Fin de prise en charge';
      default: return type;
    }
  };

  const getFormatLabel = (format: string) => {
    switch (format) {
      case 'pdf': return 'PDF';
      case 'docx': return 'Word';
      case 'html': return 'HTML';
      default: return format.toUpperCase();
    }
  };

  const getStatusIcon = (statut: string) => {
    return statut === 'actif' ? <CheckCircle className="w-4 h-4 text-green-500" /> : <XCircle className="w-4 h-4 text-red-500" />;
  };

  const handleEdit = (template: DocumentTemplate) => {
    setSelectedTemplate(template);
    setEditingTemplate({
      ...template,
      couleurPrincipale: template.couleurPrincipale || getTemplateDefaultColor(template.type),
      afficherLogo: template.afficherLogo ?? false,
    });
    setHiddenSections(template.hiddenSections || []);
    setIsEditing(true);
    setActiveTab('edit');
  };

  const handlePreview = (template: DocumentTemplate) => {
    setPreviewTemplate(template);
    setActiveTab('preview');
  };

  const handleSave = () => {
    if (isEditing && selectedTemplate) {
      onTemplateUpdate(selectedTemplate.id, editingTemplate);
    } else if (isCreating) {
      onTemplateCreate(editingTemplate as Omit<DocumentTemplate, 'id'>);
    }
    setIsEditing(false);
    setIsCreating(false);
    setSelectedTemplate(null);
    setEditingTemplate({});
    setActiveTab('list');
  };

  const handleCancel = () => {
    setIsEditing(false);
    setIsCreating(false);
    setSelectedTemplate(null);
    setEditingTemplate({});
    setHiddenSections([]);
    setActiveTab('list');
  };

  const handleCreate = () => {
    setEditingTemplate({
      nom: '',
      type: 'facture',
      description: '',
      contenu: '',
      variables: [],
      statut: 'actif',
      dateCreation: new Date().toLocaleDateString('fr-FR'),
      dateModification: new Date().toLocaleDateString('fr-FR'),
      version: '1.0',
      format: 'pdf',
      hiddenSections: [],
      couleurPrincipale: companyConfig.couleurPrincipale || '#f97316',
      afficherLogo: false,
    });
    setHiddenSections([]);
    setIsCreating(true);
    setActiveTab('edit');
  };

  const handleVariableChange = (index: number, field: keyof DocumentVariable, value: string | boolean) => {
    setEditingTemplate(prev => ({
      ...prev,
      variables: prev.variables?.map((v, i) =>
        i === index ? { ...v, [field]: value } : v
      ) || []
    }));
  };

  const handleAddVariable = () => {
    setEditingTemplate(prev => ({
      ...prev,
      variables: [
        ...(prev.variables || []),
        { nom: '', description: '', type: 'texte', obligatoire: false }
      ]
    }));
  };

  const handleRemoveVariable = (index: number) => {
    setEditingTemplate(prev => ({
      ...prev,
      variables: prev.variables?.filter((_, i) => i !== index) || []
    }));
  };

  const generatePreviewContent = (template: DocumentTemplate | Partial<DocumentTemplate>) => {
    if (!template.contenu) return '';

    // Charger la config entreprise pour l'aperçu
    const cfg = loadCompanyConfig();
    const companyVars = cfg ? companyConfigToVariables(cfg) : {};

    let content = template.contenu;

    // 1. Injecter les variables entreprise (priorité basse)
    Object.entries(companyVars).forEach(([key, value]) => {
      if (value) content = content.replace(new RegExp(`{{${key}}}`, 'g'), value);
    });

    // 2. Injecter les variables du template (priorité haute)
    const variables = template.variables || [];
    variables.forEach(variable => {
      const placeholder = `{{${variable.nom}}}`;
      const example = variable.exemple || getDefaultExample(variable.type);
      content = content.replace(new RegExp(placeholder, 'g'), example);
    });

    // 3. Date actuelle
    const today = new Date().toLocaleDateString('fr-FR');
    content = content.replace(/{{DATE_ACTUELLE}}/g, today).replace(/{{date_generation}}/g, today);

    return content;
  };

  const getDefaultExample = (type: string) => {
    switch (type) {
      case 'texte': return 'Exemple de texte';
      case 'nombre': return '123';
      case 'date': return '01/01/2024';
      case 'email': return 'exemple@email.com';
      case 'telephone': return '01 23 45 67 89';
      case 'adresse': return '123 Rue Example, 75000 Paris';
      case 'montant': return '150,00 €';
      default: return 'Valeur exemple';
    }
  };

  const getCurrentPreviewTemplate = () => {
    if (isEditing || isCreating) {
      return editingTemplate;
    }
    return previewTemplate;
  };

  const handleGeneratePDF = (template: DocumentTemplate) => {
    setPdfTemplate(template);
    // Pré-remplir avec les exemples
    const examples = getVariableExamples(template);
    // Normalise les variables de type date pour <input type="date"> (YYYY-MM-DD requis)
    const today = new Date().toISOString().split('T')[0];
    template.variables.forEach(variable => {
      if (variable.type === 'date') {
        let val = examples[variable.nom] || '';
        if (!val) {
          val = today;
        } else {
          // Convertir DD/MM/YYYY → YYYY-MM-DD
          const m = val.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
          if (m) val = `${m[3]}-${m[2]}-${m[1]}`;
        }
        examples[variable.nom] = val;
      }
    });
    setPdfVariables(examples);
    setIsPDFModalOpen(true);
  };

  const handlePDFModalClose = () => {
    setIsPDFModalOpen(false);
    setPdfTemplate(null);
    setPdfVariables({});
  };

  const handlePDFVariableChange = (variableName: string, value: string) => {
    setPdfVariables(prev => ({
      ...prev,
      [variableName]: value
    }));
  };

  const validatePDFVariables = () => {
    if (!pdfTemplate) return [];
    return validateRequiredVariables(pdfTemplate, pdfVariables);
  };

  const currentPreviewTemplate = getCurrentPreviewTemplate();

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Gestion des Documents Types</h2>
          <p className="text-gray-600">Configurez vos modèles de documents avec variables dynamiques</p>
        </div>
        <Button onClick={handleCreate} className="flex items-center gap-2">
          <Plus className="w-4 h-4" />
          Nouveau modèle
        </Button>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="list">Modèles</TabsTrigger>
          <TabsTrigger value="edit">Édition</TabsTrigger>
          <TabsTrigger value="preview">Aperçu</TabsTrigger>
          <TabsTrigger value="config" className="flex items-center gap-1">
            <Building2 className="w-4 h-4" />
            Configuration
          </TabsTrigger>
        </TabsList>

        <TabsContent value="list" className="space-y-4">
          <div className="flex gap-4">
            <div className="flex-1">
              <Label htmlFor="type-filter">Filtrer par type</Label>
              <select
                id="type-filter"
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className="w-full p-2 border border-gray-300 rounded-md"
              >
                <option value="all">Tous les types</option>
                <option value="facture">Facture</option>
                <option value="bon_reservation">Bon de réservation</option>
                <option value="prolongation_reservation">Prolongation</option>
                <option value="fin_prise_charge">Fin de prise en charge</option>
              </select>
            </div>
            <div className="flex-1">
              <Label htmlFor="status-filter">Filtrer par statut</Label>
              <select
                id="status-filter"
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="w-full p-2 border border-gray-300 rounded-md"
              >
                <option value="all">Tous les statuts</option>
                <option value="actif">Actif</option>
                <option value="inactif">Inactif</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4">
            {filteredTemplates.map(template => (
              <Card key={template.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="text-2xl">{getTypeIcon(template.type)}</div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-semibold">{template.nom}</h3>
                          {getStatusIcon(template.statut)}
                        </div>
                        <p className="text-sm text-gray-600">{template.description}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <Badge variant="outline">
                            {getTypeLabel(template.type)}
                          </Badge>
                          <Badge variant="secondary">
                            {getFormatLabel(template.format)}
                          </Badge>
                          <Badge variant="outline">
                            v{template.version}
                          </Badge>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleEdit(template)}
                      >
                        <Edit className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handlePreview(template)}
                      >
                        <Eye className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onTemplateDuplicate(template.id)}
                      >
                        <Copy className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleGeneratePDF(template)}
                      >
                        <FileDown className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onTemplateDelete(template.id)}
                        className="text-red-600 hover:text-red-700"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                  <div className="mt-3 text-xs text-gray-500">
                    <div className="flex items-center gap-4">
                      <span>Créé le {template.dateCreation}</span>
                      <span>Modifié le {template.dateModification}</span>
                      <span>{template.variables.length} variables</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="edit" className="space-y-4">
          {(isEditing || isCreating) ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              <Card>
                <CardHeader>
                  <CardTitle>
                    {isEditing ? 'Modifier le modèle' : 'Nouveau modèle'}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="nom">Nom du modèle</Label>
                      <Input
                        id="nom"
                        value={editingTemplate.nom || ''}
                        onChange={(e) => setEditingTemplate(prev => ({ ...prev, nom: e.target.value }))}
                        placeholder="Ex: Facture Standard"
                      />
                    </div>
                    <div>
                      <Label htmlFor="type">Type de document</Label>
                      <select
                        id="type"
                        value={editingTemplate.type || 'facture'}
                        onChange={(e) => { setEditingTemplate(prev => ({ ...prev, type: e.target.value as DocumentType, hiddenSections: [] })); setHiddenSections([]); }}
                        className="w-full p-2 border border-gray-300 rounded-md"
                      >
                        <option value="facture">Facture</option>
                        <option value="bon_reservation">Bon de réservation</option>
                        <option value="prolongation_reservation">Prolongation</option>
                        <option value="fin_prise_charge">Fin de prise en charge</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="description">Description</Label>
                    <Input
                      id="description"
                      value={editingTemplate.description || ''}
                      onChange={(e) => setEditingTemplate(prev => ({ ...prev, description: e.target.value }))}
                      placeholder="Description du modèle"
                    />
                  </div>

                  {/* ── Couleur & Logo ── */}
                  {TEMPLATE_SECTIONS[editingTemplate.type as string] && (
                    <div className="grid grid-cols-2 gap-4">
                      {/* Couleur */}
                      <div>
                        <Label className="text-sm font-semibold text-gray-800">Couleur principale</Label>
                        <div className="flex gap-2 items-center mt-1">
                          <input
                            type="color"
                            value={editingTemplate.couleurPrincipale || '#f97316'}
                            onChange={e => setEditingTemplate(p => ({ ...p, couleurPrincipale: e.target.value }))}
                            className="w-10 h-10 rounded border cursor-pointer flex-shrink-0"
                          />
                          <Input
                            value={editingTemplate.couleurPrincipale || '#f97316'}
                            onChange={e => setEditingTemplate(p => ({ ...p, couleurPrincipale: e.target.value }))}
                            className="font-mono text-sm"
                          />
                        </div>
                      </div>
                      {/* Logo */}
                      <div>
                        <Label className="text-sm font-semibold text-gray-800">Afficher le logo</Label>
                        <div className="flex items-center gap-3 mt-2">
                          <button
                            type="button"
                            onClick={() => setEditingTemplate(p => ({ ...p, afficherLogo: !p.afficherLogo }))}
                            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${editingTemplate.afficherLogo ? 'bg-green-500' : 'bg-gray-300'}`}
                          >
                            <span className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${editingTemplate.afficherLogo ? 'translate-x-[18px]' : 'translate-x-0.5'}`} />
                          </button>
                          {editingTemplate.afficherLogo && (
                            companyConfig.logo
                              ? <img src={companyConfig.logo} alt="Logo" className="h-8 w-auto object-contain border rounded bg-white p-0.5" />
                              : <span className="text-xs text-amber-600">Aucun logo dans Configuration</span>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* ── Section visibility toggles (when modern template exists) ── */}
                  {TEMPLATE_SECTIONS[editingTemplate.type as string] ? (
                    <div>
                      <Label className="text-sm font-semibold text-gray-800">Sections du document</Label>
                      <p className="text-xs text-gray-500 mb-2">Activez ou désactivez les sections visibles dans le document généré</p>
                      <div className="space-y-1">
                        {TEMPLATE_SECTIONS[editingTemplate.type as string].map(section => {
                          const isVisible = !hiddenSections.includes(section.id);
                          return (
                            <div key={section.id} className={`flex items-center justify-between px-3 py-2 rounded-lg border transition-colors ${isVisible ? 'bg-white border-gray-200' : 'bg-gray-50 border-gray-100 opacity-60'}`}>
                              <div className="min-w-0">
                                <span className="text-sm font-medium text-gray-800">{section.label}</span>
                                <p className="text-xs text-gray-500 truncate">{section.description}</p>
                              </div>
                              {section.required ? (
                                <span className="text-[11px] text-gray-400 italic shrink-0 ml-2">Obligatoire</span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => toggleSection(section.id)}
                                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ml-2 ${isVisible ? 'bg-green-500' : 'bg-gray-300'}`}
                                >
                                  <span className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${isVisible ? 'translate-x-[18px]' : 'translate-x-0.5'}`} />
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div>
                      <Label htmlFor="contenu">Contenu du modèle</Label>
                      <Textarea
                        id="contenu"
                        value={editingTemplate.contenu || ''}
                        onChange={(e) => setEditingTemplate(prev => ({ ...prev, contenu: e.target.value }))}
                        placeholder="Contenu du document avec variables {{variable}}"
                        rows={10}
                        className="font-mono text-sm"
                      />
                      <p className="text-xs text-gray-500 mt-1">
                        Utilisez <code>&#123;&#123;variable&#125;&#125;</code> pour insérer des variables dynamiques
                      </p>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="format">Format</Label>
                      <select
                        id="format"
                        value={editingTemplate.format || 'pdf'}
                        onChange={(e) => setEditingTemplate(prev => ({ ...prev, format: e.target.value as 'pdf' | 'docx' | 'html' }))}
                        className="w-full p-2 border border-gray-300 rounded-md"
                      >
                        <option value="pdf">PDF</option>
                        <option value="docx">Word</option>
                        <option value="html">HTML</option>
                      </select>
                    </div>
                    <div>
                      <Label htmlFor="statut">Statut</Label>
                      <select
                        id="statut"
                        value={editingTemplate.statut || 'actif'}
                        onChange={(e) => setEditingTemplate(prev => ({ ...prev, statut: e.target.value as 'actif' | 'inactif' }))}
                        className="w-full p-2 border border-gray-300 rounded-md"
                      >
                        <option value="actif">Actif</option>
                        <option value="inactif">Inactif</option>
                      </select>
                    </div>
                  </div>

                  {/* ── Variables du document ── 3 sections claires ── */}
                  <div className="space-y-3">
                    <Label className="text-sm font-semibold text-gray-800">Variables du document</Label>

                    {/* ── Section 1 : Données entreprise ── */}
                    {(() => {
                      const cfg = loadCompanyConfig();
                      const cfgVars = cfg ? companyConfigToVariables(cfg) : {};
                      const companyVarsHere = (editingTemplate.variables || []).filter(v => COMPANY_AUTO_VAR_NAMES.has(v.nom));
                      if (companyVarsHere.length === 0) return null;
                      return (
                        <div className="rounded-lg border border-orange-200 overflow-hidden">
                          <div className="bg-orange-50 px-3 py-2 flex items-center justify-between flex-wrap gap-2">
                            <div className="flex items-center gap-2">
                              <Building2 className="w-4 h-4 text-orange-500 shrink-0" />
                              <span className="text-sm font-semibold text-orange-800">Données entreprise</span>
                              <span className="text-[11px] bg-orange-200 text-orange-700 px-2 py-0.5 rounded-full font-medium">Auto-remplies depuis Configuration</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => setActiveTab('config')}
                              className="text-xs text-orange-600 underline hover:text-orange-800"
                            >
                              Modifier dans Configuration →
                            </button>
                          </div>
                          <div className="p-3 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                            {companyVarsHere.map(v => {
                              const val = cfgVars[v.nom];
                              return (
                                <div key={v.nom} className="flex items-center gap-2 text-xs">
                                  <code className="bg-orange-100 text-orange-700 px-1.5 py-0.5 rounded font-mono shrink-0">{`{{${v.nom}}}`}</code>
                                  <span className="text-gray-400">→</span>
                                  {val ? (
                                    <span className="text-green-700 font-medium truncate">{val}</span>
                                  ) : (
                                    <span className="text-amber-500 italic">⚠ Non configuré</span>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })()}

                    {/* ── Section 2 : Données métier ── */}
                    {(() => {
                      const bizVars = (editingTemplate.variables || []).filter(v => PLATFORM_BUSINESS_VAR_NAMES.has(v.nom));
                      if (bizVars.length === 0) return null;
                      return (
                        <div className="rounded-lg border border-blue-200 overflow-hidden">
                          <div className="bg-blue-50 px-3 py-2 flex items-center gap-2">
                            <FileText className="w-4 h-4 text-blue-500 shrink-0" />
                            <span className="text-sm font-semibold text-blue-800">Données métier</span>
                            <span className="text-[11px] bg-blue-200 text-blue-700 px-2 py-0.5 rounded-full font-medium">Injectées par la plateforme</span>
                          </div>
                          <div className="p-3">
                            <div className="flex flex-wrap gap-1 mb-2">
                              {bizVars.map(v => (
                                <span key={v.nom} title={v.description} className="inline-flex items-center bg-blue-50 border border-blue-200 text-blue-700 text-xs px-2 py-0.5 rounded-full font-mono cursor-help">
                                  {`{{${v.nom}}}`}
                                </span>
                              ))}
                            </div>
                            <p className="text-xs text-blue-600">Ces valeurs sont extraites automatiquement de vos réservations, clients et calculs de la plateforme. Non modifiables ici.</p>
                          </div>
                        </div>
                      );
                    })()}

                    {/* ── Section 3 : Variables personnalisées ── */}
                    {(() => {
                      const customVars = (editingTemplate.variables || [])
                        .map((v, idx) => ({ v, idx }))
                        .filter(({ v }) => !COMPANY_AUTO_VAR_NAMES.has(v.nom) && !PLATFORM_BUSINESS_VAR_NAMES.has(v.nom));
                      return (
                        <div className="rounded-lg border border-gray-200 overflow-hidden">
                          <div className="bg-gray-50 px-3 py-2 flex items-center gap-2">
                            <Edit className="w-4 h-4 text-gray-500 shrink-0" />
                            <span className="text-sm font-semibold text-gray-700">Variables personnalisées</span>
                            <span className="text-[11px] bg-gray-200 text-gray-600 px-2 py-0.5 rounded-full font-medium">Modifiables</span>
                          </div>
                          <div className="p-3 space-y-2">
                            {customVars.length === 0 && (
                              <p className="text-xs text-gray-400 italic">Toutes les variables de ce modèle sont gérées automatiquement.</p>
                            )}
                            {customVars.map(({ v: variable, idx }) => (
                              <div key={idx} className="flex flex-wrap gap-2 items-end border p-2 rounded-md bg-white">
                                <div className="flex-1 min-w-[100px]">
                                  <Label className="text-xs">Nom</Label>
                                  <Input
                                    value={variable.nom}
                                    onChange={e => handleVariableChange(idx, 'nom', e.target.value)}
                                    placeholder="nom_variable"
                                    className="h-8 text-sm"
                                  />
                                </div>
                                <div className="flex-1 min-w-[90px]">
                                  <Label className="text-xs">Type</Label>
                                  <select
                                    value={variable.type}
                                    onChange={e => handleVariableChange(idx, 'type', e.target.value)}
                                    className="w-full p-1.5 text-sm border border-gray-300 rounded-md"
                                  >
                                    <option value="texte">Texte</option>
                                    <option value="nombre">Nombre</option>
                                    <option value="date">Date</option>
                                    <option value="email">Email</option>
                                    <option value="telephone">Téléphone</option>
                                    <option value="adresse">Adresse</option>
                                    <option value="montant">Montant</option>
                                  </select>
                                </div>
                                <div className="flex-1 min-w-[120px]">
                                  <Label className="text-xs">Description</Label>
                                  <Input
                                    value={variable.description}
                                    onChange={e => handleVariableChange(idx, 'description', e.target.value)}
                                    placeholder="Description"
                                    className="h-8 text-sm"
                                  />
                                </div>
                                <div className="min-w-[70px]">
                                  <Label className="text-xs">Obligatoire</Label>
                                  <select
                                    value={variable.obligatoire ? 'oui' : 'non'}
                                    onChange={e => handleVariableChange(idx, 'obligatoire', e.target.value === 'oui')}
                                    className="w-full p-1.5 text-sm border border-gray-300 rounded-md"
                                  >
                                    <option value="oui">Oui</option>
                                    <option value="non">Non</option>
                                  </select>
                                </div>
                                <div className="flex-1 min-w-[100px]">
                                  <Label className="text-xs">Exemple</Label>
                                  <Input
                                    value={variable.exemple || ''}
                                    onChange={e => handleVariableChange(idx, 'exemple', e.target.value)}
                                    placeholder="Ex: valeur"
                                    className="h-8 text-sm"
                                  />
                                </div>
                                <Button variant="outline" size="icon" onClick={() => handleRemoveVariable(idx)} className="text-red-500 hover:text-red-700 h-8 w-8">
                                  <Trash2 className="w-3.5 h-3.5" />
                                </Button>
                              </div>
                            ))}
                            <Button type="button" variant="secondary" onClick={handleAddVariable} size="sm" className="mt-1">
                              <Plus className="w-3.5 h-3.5 mr-1.5" /> Ajouter une variable
                            </Button>
                          </div>
                        </div>
                      );
                    })()}
                  </div>

                  <div className="flex justify-end gap-2">
                    <Button variant="outline" onClick={handleCancel}>
                      <X className="w-4 h-4 mr-2" />
                      Annuler
                    </Button>
                    <Button onClick={handleSave}>
                      <Save className="w-4 h-4 mr-2" />
                      {isEditing ? 'Modifier' : 'Créer'}
                    </Button>
                  </div>
                </CardContent>
              </Card>

              <div className="sticky top-4" style={{ height: 'calc(100vh - 0.5rem)' }}>
              <Card className="flex flex-col h-full overflow-hidden">
                <CardHeader className="pb-2 flex-shrink-0">
                  <CardTitle>Aperçu en temps réel</CardTitle>
                  <CardDescription>
                    Le rendu réel du document avec vos données de configuration
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex-1 overflow-hidden p-2">
                  {(() => {
                    const type = editingTemplate.type as string;
                    const modernHtml = renderModernPreviewWithSections(type, hiddenSections, editingTemplate.couleurPrincipale, editingTemplate.afficherLogo);
                    if (modernHtml) {
                      return (
                        <div className="border rounded-lg bg-white overflow-hidden h-full flex flex-col">
                          <div className="flex items-center gap-2 px-3 py-2 border-b bg-gray-50 flex-shrink-0">
                            <Badge variant="outline">{getTypeLabel(editingTemplate.type as DocumentType)}</Badge>
                            <span className="text-xs text-gray-500">{editingTemplate.nom || 'Sans titre'}</span>
                            {hiddenSections.length > 0 && (
                              <Badge variant="secondary" className="text-[10px]">{hiddenSections.length} section(s) masquée(s)</Badge>
                            )}
                          </div>
                          <div className="flex-1 overflow-hidden relative" style={{ minHeight: 0 }}>
                            <iframe
                              srcDoc={modernHtml}
                              className="border-0 absolute top-0 left-0"
                              style={{ width: '128%', height: '128%', transform: 'scale(0.78)', transformOrigin: 'top left' }}
                              title="Aperçu du document"
                            />
                          </div>
                        </div>
                      );
                    }
                    // Fallback for templates without modern design
                    return editingTemplate.contenu ? (
                      <div className="border rounded-lg p-4 bg-white min-h-[400px]">
                        <div className="mb-4 pb-2 border-b">
                          <h3 className="font-semibold text-lg">{editingTemplate.nom || 'Nom du modèle'}</h3>
                          <p className="text-sm text-gray-600">{editingTemplate.description || 'Description du modèle'}</p>
                        </div>
                        <div className="prose max-w-none">
                          <div
                            className="whitespace-pre-wrap text-sm"
                            dangerouslySetInnerHTML={{
                              __html: generatePreviewContent(editingTemplate).replace(/\n/g, '<br>')
                            }}
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="border rounded-lg p-8 bg-gray-50 min-h-[400px] flex items-center justify-center">
                        <div className="text-center text-gray-500">
                          <FileText className="w-12 h-12 mx-auto mb-4" />
                          <p>Sélectionnez un type de document pour voir l'aperçu</p>
                        </div>
                      </div>
                    );
                  })()}
                </CardContent>
              </Card>
              </div>
            </div>
          ) : (
            <div className="text-center py-12">
              <FileText className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-600">Sélectionnez un modèle à modifier ou créez-en un nouveau</p>
            </div>
          )}
        </TabsContent>

        <TabsContent value="preview" className="space-y-4">
          {currentPreviewTemplate ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Informations du modèle</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <Label className="text-sm font-medium text-gray-600">Nom</Label>
                    <p className="text-lg font-semibold">{currentPreviewTemplate.nom}</p>
                  </div>
                  <div>
                    <Label className="text-sm font-medium text-gray-600">Description</Label>
                    <p className="text-gray-700">{currentPreviewTemplate.description}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label className="text-sm font-medium text-gray-600">Type</Label>
                      <Badge variant="outline">{getTypeLabel(currentPreviewTemplate.type as DocumentType)}</Badge>
                    </div>
                    <div>
                      <Label className="text-sm font-medium text-gray-600">Format</Label>
                      <Badge variant="secondary">{getFormatLabel(currentPreviewTemplate.format || 'pdf')}</Badge>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label className="text-sm font-medium text-gray-600">Version</Label>
                      <p>{currentPreviewTemplate.version}</p>
                    </div>
                    <div>
                      <Label className="text-sm font-medium text-gray-600">Statut</Label>
                      <div className="flex items-center gap-2">
                        {getStatusIcon(currentPreviewTemplate.statut || 'actif')}
                        <span className="capitalize">{currentPreviewTemplate.statut}</span>
                      </div>
                    </div>
                  </div>
                  <div>
                    <Label className="text-sm font-medium text-gray-600">Variables ({currentPreviewTemplate.variables?.length || 0})</Label>
                    <div className="mt-2 space-y-2">
                                             {(currentPreviewTemplate.variables || []).map((variable, idx) => (
                         <div key={idx} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                           <div>
                             <span className="font-medium">{`{{${variable.nom}}}`}</span>
                             <span className="text-sm text-gray-600 ml-2">({variable.type})</span>
                           </div>
                           <Badge variant={variable.obligatoire ? "default" : "secondary"}>
                             {variable.obligatoire ? 'Obligatoire' : 'Optionnel'}
                           </Badge>
                         </div>
                       ))}
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Aperçu du document</CardTitle>
                  <CardDescription>
                    Rendu réel du document avec votre configuration entreprise
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {(() => {
                    const modernHtml = renderModernPreview(currentPreviewTemplate.type as string);
                    if (modernHtml) {
                      return (
                        <div className="border rounded-lg overflow-hidden bg-white" style={{ maxHeight: '700px', overflowY: 'auto' }}>
                          <iframe
                            srcDoc={modernHtml}
                            className="w-full border-0"
                            style={{ height: '680px', transform: 'scale(0.85)', transformOrigin: 'top left', width: '118%' }}
                            title="Aperçu document moderne"
                          />
                        </div>
                      );
                    }
                    return (
                      <div className="border rounded-lg p-4 bg-white min-h-[500px]">
                        <div className="mb-4 pb-2 border-b">
                          <h3 className="font-semibold text-lg">{currentPreviewTemplate.nom}</h3>
                          <p className="text-sm text-gray-600">{currentPreviewTemplate.description}</p>
                          <div className="flex gap-2 mt-2">
                            <Badge variant="outline">{getTypeLabel(currentPreviewTemplate.type as DocumentType)}</Badge>
                            <Badge variant="secondary">{getFormatLabel(currentPreviewTemplate.format || 'pdf')}</Badge>
                          </div>
                        </div>
                        <div className="prose max-w-none">
                          <div
                            className="whitespace-pre-wrap text-sm"
                            dangerouslySetInnerHTML={{
                              __html: generatePreviewContent(currentPreviewTemplate).replace(/\n/g, '<br>')
                            }}
                          />
                        </div>
                      </div>
                    );
                  })()}
                </CardContent>
              </Card>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                <Card>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-600">Total des modèles</p>
                        <p className="text-2xl font-bold text-gray-900">{templates.length}</p>
                      </div>
                      <FileText className="w-8 h-8 text-blue-500" />
                    </div>
                  </CardContent>
                </Card>
                
                <Card>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-600">Modèles actifs</p>
                        <p className="text-2xl font-bold text-green-600">
                          {templates.filter(t => t.statut === 'actif').length}
                        </p>
                      </div>
                      <CheckCircle className="w-8 h-8 text-green-500" />
                    </div>
                  </CardContent>
                </Card>
                
                <Card>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-600">Types de documents</p>
                        <p className="text-2xl font-bold text-purple-600">
                          {new Set(templates.map(t => t.type)).size}
                        </p>
                      </div>
                      <FileType className="w-8 h-8 text-purple-500" />
                    </div>
                  </CardContent>
                </Card>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Répartition par type</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {['facture', 'bon_reservation', 'prolongation_reservation', 'fin_prise_charge'].map(type => {
                        const count = templates.filter(t => t.type === type).length;
                        const percentage = templates.length > 0 ? (count / templates.length * 100).toFixed(1) : '0';
                        return (
                          <div key={type} className="flex items-center justify-between">
                            <span className="text-sm font-medium">{getTypeLabel(type as DocumentType)}</span>
                            <div className="flex items-center gap-2">
                              <div className="w-20 bg-gray-200 rounded-full h-2">
                                <div 
                                  className="bg-blue-500 h-2 rounded-full" 
                                  style={{ width: `${percentage}%` }}
                                ></div>
                              </div>
                              <span className="text-sm text-gray-600">{count}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Répartition par format</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {['pdf', 'docx', 'html'].map(format => {
                        const count = templates.filter(t => t.format === format).length;
                        const percentage = templates.length > 0 ? (count / templates.length * 100).toFixed(1) : '0';
                        return (
                          <div key={format} className="flex items-center justify-between">
                            <span className="text-sm font-medium">{getFormatLabel(format)}</span>
                            <div className="flex items-center gap-2">
                              <div className="w-20 bg-gray-200 rounded-full h-2">
                                <div 
                                  className="bg-green-500 h-2 rounded-full" 
                                  style={{ width: `${percentage}%` }}
                                ></div>
                              </div>
                              <span className="text-sm text-gray-600">{count}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle>Modèles récents</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {templates
                      .sort((a, b) => new Date(b.dateModification).getTime() - new Date(a.dateModification).getTime())
                      .slice(0, 5)
                      .map(template => (
                        <div key={template.id} className="flex items-center justify-between p-3 border rounded-lg">
                          <div className="flex items-center gap-3">
                            {getTypeIcon(template.type)}
                            <div>
                              <p className="font-medium">{template.nom}</p>
                              <p className="text-sm text-gray-600">{template.description}</p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="text-sm text-gray-600">Modifié le {template.dateModification}</p>
                            <Badge variant="outline">{getTypeLabel(template.type)}</Badge>
                          </div>
                        </div>
                      ))}
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </TabsContent>
        <TabsContent value="config" className="space-y-6">
          {/* En-tête avec indicateur de complétude */}
          {(() => {
            const { percent, missing } = getConfigCompleteness();
            const barColor = percent === 100 ? 'bg-green-500' : percent >= 60 ? 'bg-orange-500' : 'bg-red-500';
            return (
              <div className="flex flex-col gap-4">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900">Configuration de l'entreprise</h3>
                    <p className="text-sm text-gray-600 mt-1">
                      Source de vérité unique — ces informations sont injectées dans <strong>tous</strong> les documents générés.
                    </p>
                  </div>
                  <Button onClick={handleCompanyConfigSave} className="flex items-center gap-2">
                    {companyConfigSaved ? <CheckCircle className="w-4 h-4" /> : <Save className="w-4 h-4" />}
                    {companyConfigSaved ? 'Sauvegardé !' : 'Sauvegarder'}
                  </Button>
                </div>

                {/* Barre de complétude */}
                <Card className={percent === 100 ? 'border-green-200 bg-green-50' : 'border-orange-200 bg-orange-50'}>
                  <CardContent className="p-4">
                    <div className="flex items-center gap-3 mb-2">
                      {percent === 100 ? (
                        <CheckCircle className="w-5 h-5 text-green-500 shrink-0" />
                      ) : (
                        <AlertTriangle className="w-5 h-5 text-orange-500 shrink-0" />
                      )}
                      <div className="flex-1">
                        <div className="flex justify-between items-center mb-1">
                          <span className={`text-sm font-medium ${percent === 100 ? 'text-green-800' : 'text-orange-800'}`}>
                            {percent === 100 ? 'Configuration complète' : `Configuration ${percent}% — champs manquants`}
                          </span>
                          <span className="text-xs font-bold">{percent}%</span>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-2">
                          <div className={`${barColor} h-2 rounded-full transition-all duration-500`} style={{ width: `${percent}%` }} />
                        </div>
                      </div>
                    </div>
                    {missing.length > 0 && (
                      <p className="text-xs text-orange-700 mt-1 ml-8">
                        Manquants : {missing.join(', ')}
                      </p>
                    )}
                  </CardContent>
                </Card>
              </div>
            );
          })()}

          {/* Info variables */}
          <Card className="border-blue-200 bg-blue-50">
            <CardContent className="p-4">
              <div className="flex gap-3 items-start">
                <Info className="w-5 h-5 text-blue-500 mt-0.5 shrink-0" />
                <div className="text-sm text-blue-800">
                  <p className="font-medium mb-1">Comment ça fonctionne</p>
                  <p className="text-xs text-blue-700">
                    Les informations ci-dessous sont automatiquement injectées dans tous les documents.
                    Les <strong>données métier</strong> (client, dates, montants) restent gérées par la plateforme et prennent la priorité.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Identité de l'entreprise */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-orange-500" />
                  Identité de l'entreprise
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="cc-nom">Nom de l'entreprise *</Label>
                  <Input
                    id="cc-nom"
                    value={companyConfig.nom}
                    onChange={e => setCompanyConfig(p => ({ ...p, nom: e.target.value }))}
                    placeholder="Ex : Hôtel Les Oliviers"
                  />
                </div>
                <div>
                  <Label htmlFor="cc-raison">Raison sociale</Label>
                  <Input
                    id="cc-raison"
                    value={companyConfig.raisonSociale || ''}
                    onChange={e => setCompanyConfig(p => ({ ...p, raisonSociale: e.target.value }))}
                    placeholder="Ex : SARL Les Oliviers"
                  />
                </div>
                <div>
                  <Label htmlFor="cc-logo">Logo</Label>
                  <div className="space-y-2">
                    {companyConfig.logo ? (
                      <div className="flex items-center gap-3 p-3 border rounded-lg bg-gray-50">
                        <img
                          src={companyConfig.logo}
                          alt="Logo"
                          className="h-14 w-auto object-contain border rounded bg-white p-1"
                          onError={e => (e.currentTarget.style.display = 'none')}
                        />
                        <div className="flex-1">
                          <p className="text-sm text-green-700 font-medium">Logo chargé</p>
                          <button
                            type="button"
                            onClick={() => setCompanyConfig(p => ({ ...p, logo: '' }))}
                            className="text-xs text-red-500 hover:text-red-700 underline"
                          >
                            Supprimer le logo
                          </button>
                        </div>
                      </div>
                    ) : (
                      <label
                        htmlFor="cc-logo-file"
                        className="flex flex-col items-center justify-center gap-2 p-4 border-2 border-dashed border-gray-300 rounded-lg cursor-pointer hover:border-orange-400 hover:bg-orange-50 transition-colors"
                      >
                        <Upload className="w-6 h-6 text-gray-400" />
                        <span className="text-sm text-gray-600">Cliquer pour charger un logo</span>
                        <span className="text-xs text-gray-400">PNG, JPG — max 500 Ko</span>
                      </label>
                    )}
                    <input
                      id="cc-logo-file"
                      type="file"
                      accept="image/png,image/jpeg,image/svg+xml"
                      onChange={handleLogoUpload}
                      className="hidden"
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="cc-couleur">Couleur principale</Label>
                  <div className="flex gap-2 items-center">
                    <input
                      id="cc-couleur"
                      type="color"
                      value={companyConfig.couleurPrincipale || '#f97316'}
                      onChange={e => setCompanyConfig(p => ({ ...p, couleurPrincipale: e.target.value }))}
                      className="w-10 h-10 rounded border cursor-pointer"
                    />
                    <Input
                      value={companyConfig.couleurPrincipale || '#f97316'}
                      onChange={e => setCompanyConfig(p => ({ ...p, couleurPrincipale: e.target.value }))}
                      className="w-32 font-mono text-sm"
                    />
                    <span className="text-xs text-gray-500">Utilisée dans les en-têtes des documents</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Adresse */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-orange-500" />
                  Adresse
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="cc-adresse">Adresse</Label>
                  <Input
                    id="cc-adresse"
                    value={companyConfig.adresse}
                    onChange={e => setCompanyConfig(p => ({ ...p, adresse: e.target.value }))}
                    placeholder="12 rue de la Paix"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="cc-cp">Code postal</Label>
                    <Input
                      id="cc-cp"
                      value={companyConfig.codePostal}
                      onChange={e => setCompanyConfig(p => ({ ...p, codePostal: e.target.value }))}
                      placeholder="75001"
                    />
                  </div>
                  <div>
                    <Label htmlFor="cc-ville">Ville</Label>
                    <Input
                      id="cc-ville"
                      value={companyConfig.ville}
                      onChange={e => setCompanyConfig(p => ({ ...p, ville: e.target.value }))}
                      placeholder="Paris"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Coordonnées de contact */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Phone className="w-4 h-4 text-orange-500" />
                  Coordonnées de contact
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="cc-tel">Téléphone</Label>
                  <Input
                    id="cc-tel"
                    value={companyConfig.telephone}
                    onChange={e => setCompanyConfig(p => ({ ...p, telephone: e.target.value }))}
                    placeholder="01 23 45 67 89"
                  />
                </div>
                <div>
                  <Label htmlFor="cc-email">Email</Label>
                  <Input
                    id="cc-email"
                    type="email"
                    value={companyConfig.email}
                    onChange={e => setCompanyConfig(p => ({ ...p, email: e.target.value }))}
                    placeholder="contact@entreprise.fr"
                  />
                </div>
                <div>
                  <Label htmlFor="cc-site">Site web</Label>
                  <Input
                    id="cc-site"
                    value={companyConfig.siteWeb || ''}
                    onChange={e => setCompanyConfig(p => ({ ...p, siteWeb: e.target.value }))}
                    placeholder="www.entreprise.fr"
                  />
                </div>
              </CardContent>
            </Card>

            {/* Informations légales */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <FileText className="w-4 h-4 text-orange-500" />
                  Informations légales
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="cc-siret">SIRET</Label>
                    <Input
                      id="cc-siret"
                      value={companyConfig.siret || ''}
                      onChange={e => setCompanyConfig(p => ({ ...p, siret: e.target.value }))}
                      placeholder="123 456 789 00012"
                    />
                  </div>
                  <div>
                    <Label htmlFor="cc-siren">SIREN</Label>
                    <Input
                      id="cc-siren"
                      value={companyConfig.siren || ''}
                      onChange={e => setCompanyConfig(p => ({ ...p, siren: e.target.value }))}
                      placeholder="123 456 789"
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="cc-tva">TVA intracommunautaire</Label>
                  <Input
                    id="cc-tva"
                    value={companyConfig.tvaIntracommunautaire || ''}
                    onChange={e => setCompanyConfig(p => ({ ...p, tvaIntracommunautaire: e.target.value }))}
                    placeholder="FR12345678901"
                  />
                </div>
              </CardContent>
            </Card>

            {/* Informations bancaires */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-orange-500" />
                  Informations bancaires
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="cc-iban">IBAN</Label>
                  <Input
                    id="cc-iban"
                    value={companyConfig.iban || ''}
                    onChange={e => setCompanyConfig(p => ({ ...p, iban: e.target.value }))}
                    placeholder="FR76 1234 5678 9012 3456 7890 123"
                    className="font-mono text-sm"
                  />
                </div>
                <div>
                  <Label htmlFor="cc-bic">BIC</Label>
                  <Input
                    id="cc-bic"
                    value={companyConfig.bic || ''}
                    onChange={e => setCompanyConfig(p => ({ ...p, bic: e.target.value }))}
                    placeholder="BNPAFRPP"
                    className="font-mono text-sm"
                  />
                </div>
                <div>
                  <Label htmlFor="cc-conditions">Conditions de paiement</Label>
                  <Input
                    id="cc-conditions"
                    value={companyConfig.conditionsPaiement || ''}
                    onChange={e => setCompanyConfig(p => ({ ...p, conditionsPaiement: e.target.value }))}
                    placeholder="Virement bancaire"
                  />
                </div>
                <div>
                  <Label htmlFor="cc-delai">Délai de paiement</Label>
                  <Input
                    id="cc-delai"
                    value={companyConfig.delaiPaiement || ''}
                    onChange={e => setCompanyConfig(p => ({ ...p, delaiPaiement: e.target.value }))}
                    placeholder="30 jours"
                  />
                </div>
              </CardContent>
            </Card>

            {/* Textes des documents */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Edit className="w-4 h-4 text-orange-500" />
                  Textes des documents
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="cc-mentions">Mentions légales</Label>
                  <Textarea
                    id="cc-mentions"
                    value={companyConfig.mentionsLegales || ''}
                    onChange={e => setCompanyConfig(p => ({ ...p, mentionsLegales: e.target.value }))}
                    placeholder="Mentions légales, RCS, capital social..."
                    rows={3}
                    className="text-sm"
                  />
                </div>
                <div>
                  <Label htmlFor="cc-pied">Pied de page</Label>
                  <Textarea
                    id="cc-pied"
                    value={companyConfig.piedDePage || ''}
                    onChange={e => setCompanyConfig(p => ({ ...p, piedDePage: e.target.value }))}
                    placeholder="Texte affiché en bas de tous les documents..."
                    rows={2}
                    className="text-sm"
                  />
                </div>
                <div>
                  <Label htmlFor="cc-texte">Texte libre additionnel</Label>
                  <Textarea
                    id="cc-texte"
                    value={companyConfig.texteLibre || ''}
                    onChange={e => setCompanyConfig(p => ({ ...p, texteLibre: e.target.value }))}
                    placeholder="Contenu additionnel personnalisé..."
                    rows={3}
                    className="text-sm"
                  />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Aperçu réel d'un document avec la config actuelle */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex justify-between items-center">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Eye className="w-4 h-4 text-orange-500" />
                    Aperçu document avec votre configuration
                  </CardTitle>
                  <CardDescription>
                    Visualisez comment vos informations apparaissent dans un vrai document
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={configPreviewType}
                    onChange={(e) => setConfigPreviewType(e.target.value)}
                    className="p-2 text-sm border border-gray-300 rounded-md"
                  >
                    <option value="facture">Facture</option>
                    <option value="bon_reservation">Bon de Réservation</option>
                    <option value="prolongation_reservation">Prolongation</option>
                    <option value="fin_prise_charge">Fin de Prise en Charge</option>
                  </select>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setConfigPreviewOpen(!configPreviewOpen)}
                    className="flex items-center gap-1"
                  >
                    {configPreviewOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    {configPreviewOpen ? 'Réduire' : 'Afficher'}
                  </Button>
                </div>
              </div>
            </CardHeader>
            {configPreviewOpen && (
              <CardContent>
                <div className="border rounded-lg overflow-hidden bg-white shadow-inner" style={{ maxHeight: '600px', overflowY: 'auto' }}>
                  <iframe
                    srcDoc={renderModernPreview(configPreviewType) || '<p style="padding:20px;color:#999;">Aucun template moderne disponible pour ce type.</p>'}
                    className="w-full border-0"
                    style={{ height: '580px', transform: 'scale(0.75)', transformOrigin: 'top left', width: '133%' }}
                    title="Aperçu document"
                  />
                </div>
                <p className="text-xs text-gray-500 mt-2 text-center">
                  Les données client/réservation sont des exemples. Seules vos informations d'entreprise reflètent votre configuration réelle.
                </p>
              </CardContent>
            )}
          </Card>

          <div className="flex justify-end">
            <Button onClick={handleCompanyConfigSave} size="lg" className="flex items-center gap-2">
              {companyConfigSaved ? <CheckCircle className="w-4 h-4" /> : <Save className="w-4 h-4" />}
              {companyConfigSaved ? 'Configuration sauvegardée !' : 'Sauvegarder la configuration'}
            </Button>
          </div>
        </TabsContent>
      </Tabs>

      {/* Modal de prévisualisation PDF */}
      {pdfTemplate && (
        <PDFPreviewModal
          isOpen={isPDFModalOpen}
          onClose={handlePDFModalClose}
          template={pdfTemplate}
          variables={pdfVariables}
          onVariableChange={handlePDFVariableChange}
        />
      )}
    </div>
  );
} 
