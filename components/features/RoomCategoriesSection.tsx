'use client';

import React, { useState, useEffect } from 'react';
import { Plus, Users, Edit2, Trash2, Home, Check, Ruler, AlertCircle, Bed, Building, Star, Crown, Heart, Sofa, Coffee, Bath, Tv, Wifi, Key, Sun, Baby, Briefcase, TreePine, Mountain, Shield, Armchair, UtensilsCrossed, Dumbbell } from 'lucide-react';
import { useNotifications } from '../../hooks/useNotifications';
import { roomCategoriesApi } from '../../lib/api/roomCategories';
import type { RoomCategory, RoomCategoryInsert, RoomCategoryUpdate } from '../../lib/supabase';

const ICON_OPTIONS = [
  { name: 'home', label: 'Logement', Icon: Home },
  { name: 'bed', label: 'Chambre', Icon: Bed },
  { name: 'building', label: 'Immeuble', Icon: Building },
  { name: 'users', label: 'Groupe', Icon: Users },
  { name: 'star', label: 'Standard', Icon: Star },
  { name: 'crown', label: 'Premium', Icon: Crown },
  { name: 'heart', label: 'Confort', Icon: Heart },
  { name: 'sofa', label: 'Salon', Icon: Sofa },
  { name: 'armchair', label: 'Studio', Icon: Armchair },
  { name: 'coffee', label: 'Services', Icon: Coffee },
  { name: 'bath', label: 'Salle de bain', Icon: Bath },
  { name: 'tv', label: 'Multimédia', Icon: Tv },
  { name: 'wifi', label: 'Connecté', Icon: Wifi },
  { name: 'key', label: 'Accès', Icon: Key },
  { name: 'sun', label: 'Lumineux', Icon: Sun },
  { name: 'baby', label: 'Famille', Icon: Baby },
  { name: 'briefcase', label: 'Professionnel', Icon: Briefcase },
  { name: 'treepine', label: 'Extérieur', Icon: TreePine },
  { name: 'mountain', label: 'Vue', Icon: Mountain },
  { name: 'shield', label: 'Sécurisé', Icon: Shield },
  { name: 'utensils', label: 'Cuisine', Icon: UtensilsCrossed },
  { name: 'dumbbell', label: 'Sport', Icon: Dumbbell },
];

function CategoryIcon({ iconName, className }: { iconName?: string | null; className?: string }) {
  const found = ICON_OPTIONS.find(o => o.name === iconName);
  const Icon = found?.Icon ?? Home;
  return <Icon className={className ?? 'h-4 w-4 text-gray-500'} />;
}

interface RoomCategoryWithStats extends RoomCategory {
  room_count?: number;
}

interface RoomCategoriesSectionProps {
  selectedHotelId: number | null;
}

export default function RoomCategoriesSection({ selectedHotelId }: RoomCategoriesSectionProps) {
  const [categories, setCategories] = useState<RoomCategoryWithStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<RoomCategoryWithStats | null>(null);
  const [formData, setFormData] = useState<Partial<RoomCategory>>({
    name: '',
    capacity: 1,
    surface: null,
    icon: null
  });
  const { addNotification } = useNotifications();

  useEffect(() => {
    loadCategories();
  }, [selectedHotelId]);

  const loadCategories = async () => {
    try {
      setLoading(true);
      const response = await roomCategoriesApi.getCategoriesWithStats(selectedHotelId ?? undefined);

      if (response.success && response.data) {
        setCategories(response.data);
      } else {
        addNotification('error', response.error || 'Erreur lors du chargement des catégories');
      }
    } catch (error) {
      console.error('Erreur lors du chargement:', error);
      addNotification('error', 'Erreur lors du chargement des catégories');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectCategory = (category: RoomCategoryWithStats) => {
    setSelectedCategory(category);
  };

  const handleAddNew = () => {
    setFormData({
      name: '',
      capacity: 2,
      surface: 20,
      icon: null
    });
    setIsEditing(false);
    setShowForm(true);
  };

  const handleEdit = (category: RoomCategoryWithStats) => {
    setFormData(category);
    setIsEditing(true);
    setShowForm(true);
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Êtes-vous sûr de vouloir supprimer cette catégorie ?')) return;

    try {
      const response = await roomCategoriesApi.deleteCategory(id);
      
      if (response.success) {
        await loadCategories();
        addNotification('success', 'Catégorie supprimée avec succès');
        
        if (selectedCategory?.id === id) {
          setSelectedCategory(null);
        }
      } else {
        addNotification('error', response.error || 'Erreur lors de la suppression');
      }
    } catch (error) {
      console.error('Erreur lors de la suppression:', error);
      addNotification('error', 'Erreur lors de la suppression');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name || !formData.capacity) {
      addNotification('error', 'Veuillez remplir tous les champs obligatoires');
      return;
    }

    try {
      let response;
      
      if (isEditing && formData.id) {
        // Update existing category
        const updateData: RoomCategoryUpdate = {
          name: formData.name,
          capacity: formData.capacity,
          surface: formData.surface,
          icon: formData.icon
        };
        response = await roomCategoriesApi.updateCategory(formData.id, updateData);
      } else {
        // Create new category
        const insertData: RoomCategoryInsert = {
          name: formData.name || '',
          capacity: formData.capacity || 1,
          surface: formData.surface,
          icon: formData.icon,
          hotel_id: selectedHotelId
        };
        response = await roomCategoriesApi.createCategory(insertData);
      }

      if (response.success) {
        await loadCategories();
        addNotification('success', `Catégorie ${isEditing ? 'mise à jour' : 'créée'} avec succès`);
        setShowForm(false);
        setFormData({ name: '', capacity: 1, surface: null, icon: null });
      } else {
        addNotification('error', response.error || `Erreur lors de ${isEditing ? 'la mise à jour' : 'la création'}`);
      }
    } catch (error) {
      console.error('Erreur lors de la sauvegarde:', error);
      addNotification('error', `Erreur lors de ${isEditing ? 'la mise à jour' : 'la création'}`);
    }
  };

  const handleCancel = () => {
    setShowForm(false);
    setFormData({ name: '', capacity: 1, surface: null, icon: null });
  };

  const handleInputChange = (field: keyof RoomCategory, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  if (!selectedHotelId) {
    return (
      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6">
        <p className="text-yellow-800">
          Veuillez sélectionner un établissement pour gérer ses catégories de chambres.
        </p>
      </div>
    );
  }

  // Check if any category has rooms attached
  const hasRoomsAttached = categories.some(cat => cat.room_count && cat.room_count > 0);

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-gray-900">Catégories de chambres</h1>
        <p className="text-gray-600 mt-1">
          Gérez les différents types de chambres et leurs capacités d'accueil
        </p>
      </div>

      {/* Warning for categories with rooms */}
      {hasRoomsAttached && (
        <div className="mb-4 p-4 bg-amber-50 border border-amber-200 rounded-lg">
          <div className="flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-amber-600 mt-0.5" />
            <div>
              <p className="text-sm text-amber-800 font-medium">
                Certaines catégories ont des chambres rattachées
              </p>
              <p className="text-sm text-amber-700 mt-1">
                Les catégories avec des chambres ne peuvent pas être supprimées. 
                Vous devez d'abord modifier ou supprimer les chambres rattachées.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Categories List */}
      {!showForm && (
        <div className="bg-white rounded-lg shadow-sm border p-6">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-lg font-semibold">Catégories disponibles</h2>
            <button
              onClick={handleAddNew}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              <Plus className="h-4 w-4" />
              Ajouter une catégorie
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {loading ? (
              <div className="col-span-full text-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
              </div>
            ) : categories.length === 0 ? (
              <div className="col-span-full text-center py-8 text-gray-500">
                Aucune catégorie pour cet établissement. Cliquez sur "Ajouter une catégorie" pour commencer.
              </div>
            ) : (
              categories.map((category) => (
                <div
                  key={category.id}
                  className={`p-4 rounded-lg border-2 cursor-pointer transition-all ${
                    selectedCategory?.id === category.id
                      ? 'border-blue-600 bg-blue-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                  onClick={() => handleSelectCategory(category)}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <CategoryIcon iconName={category.icon} />
                        <h3 className="font-medium text-gray-900">{category.name}</h3>
                        {selectedCategory?.id === category.id && (
                          <Check className="h-4 w-4 text-blue-600" />
                        )}
                      </div>
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-2 text-sm text-gray-600">
                          <Users className="h-3 w-3" />
                          <span>Capacité: {category.capacity} personne{category.capacity > 1 ? 's' : ''}</span>
                        </div>
                        {category.surface && (
                          <div className="flex items-center gap-2 text-sm text-gray-600">
                            <Ruler className="h-3 w-3" />
                            <span>Surface: {category.surface} m²</span>
                          </div>
                        )}
                        {category.room_count !== undefined && category.room_count > 0 && (
                          <div className="flex items-center gap-2 text-sm text-blue-600">
                            <Home className="h-3 w-3" />
                            <span>{category.room_count} chambre{category.room_count > 1 ? 's' : ''} rattachée{category.room_count > 1 ? 's' : ''}</span>
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-1 ml-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleEdit(category);
                        }}
                        className="p-1.5 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"
                        title="Modifier"
                      >
                        <Edit2 className="h-3 w-3" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(category.id);
                        }}
                        className={`p-1.5 rounded transition-colors ${
                          category.room_count && category.room_count > 0
                            ? 'text-gray-400 cursor-not-allowed'
                            : 'text-gray-600 hover:text-red-600 hover:bg-red-50'
                        }`}
                        title={category.room_count && category.room_count > 0 
                          ? `${category.room_count} chambre${category.room_count > 1 ? 's' : ''} rattachée${category.room_count > 1 ? 's' : ''}. Supprimez d'abord les chambres.`
                          : 'Supprimer'
                        }
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Add/Edit Form */}
      {showForm && (
        <div className="bg-white rounded-lg shadow-sm border p-6">
          <h2 className="text-lg font-semibold mb-6">
            {isEditing ? 'Modifier la catégorie' : 'Nouvelle catégorie'}
          </h2>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Nom de la catégorie *
                </label>
                <input
                  type="text"
                  value={formData.name || ''}
                  onChange={(e) => handleInputChange('name', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Ex: Studio, F1, F2..."
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Capacité d'accueil *
                </label>
                <input
                  type="number"
                  min="1"
                  max="20"
                  value={formData.capacity || 1}
                  onChange={(e) => handleInputChange('capacity', parseInt(e.target.value))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
                <p className="mt-1 text-xs text-gray-500">
                  Nombre maximum de personnes pouvant occuper ce type de chambre
                </p>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Surface (m²)
                </label>
                <input
                  type="number"
                  min="1"
                  max="200"
                  step="0.5"
                  value={formData.surface || ''}
                  onChange={(e) => handleInputChange('surface', e.target.value ? parseFloat(e.target.value) : null)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Ex: 25.5"
                />
                <p className="mt-1 text-xs text-gray-500">
                  Superficie en mètres carrés (optionnel)
                </p>
              </div>
            </div>

            {/* Sélecteur d'icône */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Icône
              </label>
              <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-11 gap-2">
                {ICON_OPTIONS.map(({ name, label, Icon }) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => handleInputChange('icon', formData.icon === name ? null : name)}
                    title={label}
                    className={`flex flex-col items-center gap-1 p-2 rounded-lg border-2 transition-all ${
                      formData.icon === name
                        ? 'border-blue-600 bg-blue-50 text-blue-600'
                        : 'border-gray-200 hover:border-gray-300 text-gray-500'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                    <span className="text-xs leading-tight text-center truncate w-full">{label}</span>
                  </button>
                ))}
              </div>
              <p className="mt-1 text-xs text-gray-500">Cliquez sur une icône pour la sélectionner (optionnel)</p>
            </div>

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={handleCancel}
                className="px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                {isEditing ? 'Mettre à jour' : 'Créer'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}