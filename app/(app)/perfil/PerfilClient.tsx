"use client";

import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Building, MapPin, Save, Map, Upload, Paintbrush } from "lucide-react";
import { LocationPickerMap } from "@/components/maps/LocationPickerMap";
import { updateEmpresaCoordinates, updateEmpresaConfig } from "@/lib/actions/empresa";
import { uploadLogoImage } from "@/lib/actions/upload";
import { useRouter } from "next/navigation";

export function PerfilClient({ 
  initialLat, 
  initialLng,
  initialCorPrimaria,
  initialLogoUrl
}: { 
  initialLat: string; 
  initialLng: string;
  initialCorPrimaria: string;
  initialLogoUrl: string;
}) {
  const [lat, setLat] = useState(initialLat);
  const [lng, setLng] = useState(initialLng);
  const [corPrimaria, setCorPrimaria] = useState(initialCorPrimaria);
  const [logoUrl, setLogoUrl] = useState(initialLogoUrl);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  const handleSave = async () => {
    if (!lat || !lng) return alert("Selecione um local no mapa");
    setLoading(true);
    try {
      await updateEmpresaCoordinates(Number(lat), Number(lng));
      await updateEmpresaConfig({ corPrimaria, logoUrl });
      alert("Configurações salvas com sucesso!");
      router.refresh();
    } catch (err) {
      alert("Erro ao salvar: " + (err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleUploadLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      
      const res = await uploadLogoImage(formData);
      if (res.success && res.url) {
        setLogoUrl(res.url);
      } else {
        alert(res.error || "Erro ao fazer upload da logo.");
      }
    } catch (err) {
      alert("Erro ao fazer upload: " + (err as Error).message);
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const defaultLoc = initialLat && initialLng 
    ? { lat: Number(initialLat), lng: Number(initialLng) }
    : undefined;

  return (
    <div className="flex-1 p-8 bg-zinc-50 min-h-screen">
      <div className="max-w-2xl mx-auto bg-white rounded-2xl shadow-sm border p-8">
        <div className="flex items-center gap-3 mb-8">
          <div className="p-3 bg-primary/10 text-primary rounded-xl">
            <Building className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-zinc-900">Perfil da Empresa</h1>
            <p className="text-zinc-500">Configurações gerais e Depósito Base</p>
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-zinc-50 p-6 rounded-xl border border-zinc-100">
            <h3 className="font-semibold text-zinc-900 flex items-center mb-4">
              <Paintbrush className="w-4 h-4 mr-2 text-zinc-400" /> Personalização da Plataforma
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="text-sm font-semibold text-zinc-700 mb-2 block">Logomarca da Empresa</label>
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-lg border bg-white flex items-center justify-center overflow-hidden shrink-0">
                    {logoUrl ? (
                      <img src={logoUrl} alt="Logo" className="w-full h-full object-contain p-1" />
                    ) : (
                      <Building className="w-6 h-6 text-zinc-300" />
                    )}
                  </div>
                  <div>
                    <input 
                      type="file" 
                      accept="image/*" 
                      className="hidden" 
                      ref={fileInputRef}
                      onChange={handleUploadLogo} 
                    />
                    <Button 
                      variant="outline" 
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploading}
                    >
                      <Upload className="w-4 h-4 mr-2" />
                      {uploading ? "Enviando..." : "Alterar Logo"}
                    </Button>
                    <p className="text-xs text-zinc-500 mt-2">Recomendado: 256x256px (PNG ou JPG)</p>
                  </div>
                </div>
              </div>
              
              <div>
                <label className="text-sm font-semibold text-zinc-700 mb-2 block">Cor Principal</label>
                <div className="flex items-center gap-3">
                  <input 
                    type="color" 
                    value={corPrimaria}
                    onChange={(e) => setCorPrimaria(e.target.value)}
                    className="w-12 h-12 p-1 rounded-lg border cursor-pointer"
                  />
                  <Input 
                    value={corPrimaria}
                    onChange={(e) => setCorPrimaria(e.target.value)}
                    className="w-32 uppercase font-mono text-sm"
                    maxLength={7}
                  />
                </div>
                <p className="text-xs text-zinc-500 mt-2">Cor usada em botões, menus e links.</p>
              </div>
            </div>
          </div>
          <div className="bg-zinc-50 p-6 rounded-xl border border-zinc-100">
            <h3 className="font-semibold text-zinc-900 flex items-center mb-4">
              <MapPin className="w-4 h-4 mr-2 text-zinc-400" /> Coordenadas do Depósito Base
            </h3>
            <p className="text-sm text-zinc-500 mb-4">
              Estas coordenadas serão o ponto de partida (Origem) para a roteirização do Caixeiro Viajante (TSP).
            </p>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-zinc-600 mb-1 block">Latitude</label>
                <Input value={lat} onChange={e => setLat(e.target.value)} placeholder="-23.5505" readOnly />
              </div>
              <div>
                <label className="text-xs font-semibold text-zinc-600 mb-1 block">Longitude</label>
                <Input value={lng} onChange={e => setLng(e.target.value)} placeholder="-46.6333" readOnly />
              </div>
            </div>

            <div className="mt-6 border rounded-xl overflow-hidden shadow-sm">
              <div className="bg-zinc-100 p-2 border-b flex items-center text-xs text-zinc-500">
                <Map className="w-3.5 h-3.5 mr-2" />
                Clique no mapa para marcar a posição exata do seu depósito
              </div>
              <LocationPickerMap 
                height="300px"
                defaultLocation={defaultLoc}
                onLocationSelect={(loc) => {
                  setLat(loc.lat.toString());
                  setLng(loc.lng.toString());
                }} 
              />
            </div>
          </div>

          <Button 
            onClick={handleSave} 
            disabled={loading}
            className="w-full bg-primary hover:bg-primary/90 text-primary-foreground"
            style={{ backgroundColor: corPrimaria }}
          >
            <Save className="w-4 h-4 mr-2" />
            {loading ? "Salvando..." : "Salvar Configurações"}
          </Button>
        </div>
      </div>
    </div>
  );
}
