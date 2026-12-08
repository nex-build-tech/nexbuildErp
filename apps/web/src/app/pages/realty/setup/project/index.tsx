import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router";
import axios from "@/utils/axios";
import { Page } from "@/components/shared/Page";
import { Card, Button, Badge, Spinner, Select } from "@/components/ui";
import { useCompanySite, CompanySiteSelector } from "../../_shared/CompanySiteFilter";
import {
  BuildingOfficeIcon,
  Squares2X2Icon,
  TruckIcon,
  PlusIcon,
  TagIcon,
  PencilSquareIcon,
  TrashIcon,
  ArrowDownTrayIcon,
  ArrowUpTrayIcon,
  ArrowPathIcon,
  MagnifyingGlassIcon,
  CheckCircleIcon,
  XMarkIcon,
  PhotoIcon,
  MapPinIcon,
  CalendarDaysIcon,
  ShieldCheckIcon,
  DocumentArrowDownIcon,
  SparklesIcon,
  CurrencyRupeeIcon,
  ClockIcon,
} from "@heroicons/react/24/outline";

interface PhaseItem {
  id: number;
  name: string;
  siteId: number;
}

interface WingItem {
  id: number;
  phaseId: number;
  name: string;
  totalFloors: number;
}

interface FloorItem {
  id: number;
  wingId: number;
  name: string;
  levelNo: number;
}

interface UnitItem {
  id: number;
  siteId: number;
  wingId: number;
  floorId: number;
  unitNo: string;
  unitTypeId: number;
  status: string;
  carpetArea?: string | number;
  balconyArea?: string | number;
  saleableArea?: string | number;
  facing?: string;
  baseRate?: string | number;
  floorRiseRate?: string | number;
  plcAmount?: string | number;
}

interface ParkingSlotItem {
  id: number;
  siteId: number;
  wingId?: number;
  slotNo: string;
  type: string;
  price: string | number;
  status: string;
}

interface UnitTypeItem {
  id: number;
  code: string;
  name: string;
  category: "RES" | "COM";
  defaultCarpetArea?: string | number;
}

const STORAGE_KEY = "builderp_realty_selected_site_id";

const PRESET_BANNERS = [
  {
    name: "Luxury High-Rise Tower",
    url: "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=1600&q=80",
  },
  {
    name: "Modern Glass Architectural Elevation",
    url: "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1600&q=80",
  },
  {
    name: "Premium Waterfront Residences",
    url: "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1600&q=80",
  },
  {
    name: "Skyline Sunset Penthouse",
    url: "https://images.unsplash.com/photo-1506146332389-18140dc7b2fb?auto=format&fit=crop&w=1600&q=80",
  },
];

export default function ProjectSetupWizardPage() {
  const {
    companies,
    sites,
    filteredSites,
    selectedCompanyId,
    selectedSiteId,
    setSelectedCompanyId,
    setSelectedSiteId,
    loading: filterLoading,
  } = useCompanySite({ allowAllCompanies: true, allowAllSites: false });
  const [activeTab, setActiveTab] = useState<"params" | "media" | "structure" | "unitTypes" | "units" | "parking" | "pricing">("params");

  // Price List & Audit History State
  const [activePriceList, setActivePriceList] = useState<any>(null);
  const [priceHistory, setPriceHistory] = useState<{ revisions: any[]; auditLogs: any[] }>({
    revisions: [],
    auditLogs: [],
  });
  const [savingPriceList, setSavingPriceList] = useState(false);
  const [priceListNotice, setPriceListNotice] = useState<string | null>(null);
  const [priceListForm, setPriceListForm] = useState({
    baseRate: 26250,
    floorRiseRate: 50,
    floorRiseFromFloor: 4,
    parkingPrice: 500000,
    parkingType: "stilt" as "open" | "stilt" | "podium" | "basement" | "tower",
    parkingGstPct: 5,
    effectiveFrom: new Date().toISOString().split("T")[0],
    reason: "",
    applyToAvailableUnits: false,
  });
  
  // Loading state (triggers full loader on mount and when project is switched)
  const [loading, setLoading] = useState(true);

  // Settings State
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsSuccessNotice, setSettingsSuccessNotice] = useState<string | null>(null);
  const [settingsData, setSettingsData] = useState({
    reraNo: "",
    launchDate: "",
    possessionDate: "",
    stampDutyPct: "6.0000",
    metroCessPct: "0.0000",
    registrationPct: "1.0000",
    registrationCap: "30000.00",
    interestRatePa: "12.0000",
    interestGraceDays: 10,
    gstRateUnderConstruction: "5.0000",
    holdHoursDefault: 48,
    cpTagValidityDays: 60,
    letterheadHtml: "",
    bankDetailsText: "",
    companyName: "",
    address: "",
    phone: "",
    email: "",
    cin: "",
    gstin: "",
    pan: "",
    logoUrl: "",
    bannerUrl: "",
    brochureUrl: "",
    imagesJson: "[]",
  });

  // Project Gallery Images
  const [projectImages, setProjectImages] = useState<string[]>([]);
  const [newImageUrl, setNewImageUrl] = useState("");

  // Structure Data
  const [phases, setPhases] = useState<PhaseItem[]>([]);
  const [wings, setWings] = useState<WingItem[]>([]);
  const [floors, setFloors] = useState<FloorItem[]>([]);
  const [units, setUnits] = useState<UnitItem[]>([]);
  const [parkingSlots, setParkingSlots] = useState<ParkingSlotItem[]>([]);
  const [unitTypes, setUnitTypes] = useState<UnitTypeItem[]>([]);

  // Project Switcher Modal
  const [projectSwitcherOpen, setProjectSwitcherOpen] = useState(false);
  const [projectSearchQuery, setProjectSearchQuery] = useState("");
  const [switcherCompanyFilter, setSwitcherCompanyFilter] = useState<number | "all">("all");

  // Filtering & Pagination State
  const [unitSearch, setUnitSearch] = useState("");
  const [unitWingFilter, setUnitWingFilter] = useState<string>("all");
  const [unitStatusFilter, setUnitStatusFilter] = useState<string>("all");
  const [unitPage, setUnitPage] = useState(1);
  const unitsPerPage = 25;

  const [parkingTypeFilter, setParkingTypeFilter] = useState<string>("all");
  const [parkingStatusFilter, setParkingStatusFilter] = useState<string>("all");
  const [parkingSearch, setParkingSearch] = useState("");

  const [unitTypeSearch, setUnitTypeSearch] = useState("");

  // Modals state
  const [bulkStructureModalOpen, setBulkStructureModalOpen] = useState(false);
  const [generatingStructure, setGeneratingStructure] = useState(false);
  const [structureForm, setStructureForm] = useState({
    phaseName: "Building Phase 1",
    wingName: "Wing A",
    totalFloors: 15,
    groundFloor: true,
  });

  // Add / Edit Wing Modal
  const [wingModalOpen, setWingModalOpen] = useState(false);
  const [editingWing, setEditingWing] = useState<WingItem | null>(null);
  const [savingWing, setSavingWing] = useState(false);
  const [wingForm, setWingForm] = useState({
    phaseId: 0,
    newPhaseName: "",
    name: "",
    totalFloors: 15,
    groundFloor: true,
    generateFloors: true,
  });

  // Unit Type Modal
  const [unitTypeModalOpen, setUnitTypeModalOpen] = useState(false);
  const [editingUnitType, setEditingUnitType] = useState<UnitTypeItem | null>(null);
  const [savingUnitType, setSavingUnitType] = useState(false);
  const [unitTypeForm, setUnitTypeForm] = useState({
    code: "",
    name: "",
    category: "RES" as "RES" | "COM",
    defaultCarpetArea: 650,
  });

  // Single Unit Modal
  const [unitModalOpen, setUnitModalOpen] = useState(false);
  const [editingUnit, setEditingUnit] = useState<UnitItem | null>(null);
  const [savingUnit, setSavingUnit] = useState(false);
  const [unitForm, setUnitForm] = useState({
    wingId: 0,
    floorId: 0,
    unitNo: "",
    unitTypeId: 0,
    carpetArea: 650,
    balconyArea: 50,
    saleableArea: 900,
    facing: "East",
    baseRate: 26000,
    floorRiseRate: 50,
    plcAmount: 0,
    status: "available",
  });

  // Bulk Units Generator Modal
  const [bulkUnitsModalOpen, setBulkUnitsModalOpen] = useState(false);
  const [generatingUnits, setGeneratingUnits] = useState(false);
  const [bulkUnitsForm, setBulkUnitsForm] = useState({
    wingId: 0,
    startFloor: 1,
    endFloor: 15,
    floorRiseRate: 50,
    plcAmount: 0,
    configs: [
      {
        unitTypeId: 0,
        count: 2,
        carpetArea: 650,
        balconyArea: 50,
        baseRate: 26000,
        facing: "East",
      },
    ],
  });

  // Single Parking Modal
  const [parkingSlotModalOpen, setParkingSlotModalOpen] = useState(false);
  const [editingParkingSlot, setEditingParkingSlot] = useState<ParkingSlotItem | null>(null);
  const [savingParkingSlot, setSavingParkingSlot] = useState(false);
  const [parkingSlotForm, setParkingSlotForm] = useState({
    slotNo: "",
    type: "stilt" as "open" | "stilt" | "podium" | "basement" | "tower",
    price: 500000,
    status: "available" as "available" | "hold" | "booked",
  });

  // Parking Batch Generator Modal
  const [parkingBatchModalOpen, setParkingBatchModalOpen] = useState(false);
  const [generatingParking, setGeneratingParking] = useState(false);
  const [deletingAllParking, setDeletingAllParking] = useState(false);
  const [parkingBatchForm, setParkingBatchForm] = useState<{
    type: "open" | "stilt" | "podium" | "basement" | "tower";
    prefix: string;
    from: number;
    to: number;
    price: number;
    replaceExisting: boolean;
  }>({
    type: "stilt",
    prefix: "P-ST",
    from: 1,
    to: 20,
    price: 500000,
    replaceExisting: false,
  });

  // Elevation Info Drawer / Tooltip
  const [showElevationInfo, setShowElevationInfo] = useState(false);

  useEffect(() => {
    if (selectedSiteId) {
      loadSiteSetupData(selectedSiteId);
    } else if (!filterLoading) {
      setLoading(false);
    }
  }, [selectedSiteId, filterLoading]);

  const currentSite = useMemo(() => {
    return sites.find((s) => s.id === selectedSiteId);
  }, [sites, selectedSiteId]);

  const loadSiteSetupData = async (siteId: number) => {
    try {
      setLoading(true);
      setSettingsSuccessNotice(null);

      // 1. Settings
      try {
        const sRes = await axios.get(`/realty/setup/project-settings?siteId=${siteId}`);
        const data = sRes.data?.data?.settings || sRes.data?.settings;
        if (data) {
          let parsedImages: string[] = [];
          if (data.imagesJson) {
            try {
              parsedImages = typeof data.imagesJson === "string" ? JSON.parse(data.imagesJson) : data.imagesJson;
            } catch {}
          }
          setProjectImages(Array.isArray(parsedImages) ? parsedImages : []);

          setSettingsData({
            reraNo: data.reraNo || "",
            launchDate: data.launchDate ? data.launchDate.split("T")[0] : "",
            possessionDate: data.possessionDate ? data.possessionDate.split("T")[0] : "",
            stampDutyPct: data.stampDutyPct || "6.0000",
            metroCessPct: data.metroCessPct || "0.0000",
            registrationPct: data.registrationPct || "1.0000",
            registrationCap: data.registrationCap || "30000.00",
            interestRatePa: data.interestRatePa || "12.0000",
            interestGraceDays: data.interestGraceDays ?? 10,
            gstRateUnderConstruction: data.gstRateUnderConstruction || "5.0000",
            holdHoursDefault: data.holdHoursDefault ?? 48,
            cpTagValidityDays: data.cpTagValidityDays ?? 60,
            letterheadHtml: data.letterheadHtml || "",
            bankDetailsText: data.bankDetailsText || "",
            companyName: data.companyName || "",
            address: data.address || "",
            phone: data.phone || "",
            email: data.email || "",
            cin: data.cin || "",
            gstin: data.gstin || "",
            pan: data.pan || "",
            logoUrl: data.logoUrl || "",
            bannerUrl: data.bannerUrl || "",
            brochureUrl: data.brochureUrl || "",
            imagesJson: data.imagesJson || "[]",
          });
        } else {
          setProjectImages([]);
          setSettingsData({
            reraNo: "",
            launchDate: "",
            possessionDate: "",
            stampDutyPct: "6.0000",
            metroCessPct: "0.0000",
            registrationPct: "1.0000",
            registrationCap: "30000.00",
            interestRatePa: "12.0000",
            interestGraceDays: 10,
            gstRateUnderConstruction: "5.0000",
            holdHoursDefault: 48,
            cpTagValidityDays: 60,
            letterheadHtml: "",
            bankDetailsText: "",
            companyName: "",
            address: "",
            phone: "",
            email: "",
            cin: "",
            gstin: "",
            pan: "",
            logoUrl: "",
            bannerUrl: "",
            brochureUrl: "",
            imagesJson: "[]",
          });
        }
      } catch {
        setProjectImages([]);
        setSettingsData({
          reraNo: "",
          launchDate: "",
          possessionDate: "",
          stampDutyPct: "6.0000",
          metroCessPct: "0.0000",
          registrationPct: "1.0000",
          registrationCap: "30000.00",
          interestRatePa: "12.0000",
          interestGraceDays: 10,
          gstRateUnderConstruction: "5.0000",
          holdHoursDefault: 48,
          cpTagValidityDays: 60,
          letterheadHtml: "",
          bankDetailsText: "",
          companyName: "",
          address: "",
          phone: "",
          email: "",
          cin: "",
          gstin: "",
          pan: "",
          logoUrl: "",
          bannerUrl: "",
          brochureUrl: "",
          imagesJson: "[]",
        });
      }

      // 2. Phases & Wings & Floors for this site
      const pRes = await axios.get(`/realty/setup/phases?siteId=${siteId}`);
      const pList = pRes.data?.data || pRes.data || [];
      setPhases(Array.isArray(pList) ? pList : []);

      const wRes = await axios.get(`/realty/setup/wings?siteId=${siteId}`);
      const wList = wRes.data?.data || wRes.data || [];
      setWings(Array.isArray(wList) ? wList : []);

      const flRes = await axios.get(`/realty/setup/floors?siteId=${siteId}`);
      const flList = flRes.data?.data || flRes.data || [];
      setFloors(Array.isArray(flList) ? flList : []);

      // 3. Units for this site
      const uRes = await axios.get(`/realty/setup/units?siteId=${siteId}`);
      const uList = uRes.data?.data || uRes.data || [];
      setUnits(Array.isArray(uList) ? uList : []);

      // 4. Parking for this site
      const pkRes = await axios.get(`/realty/setup/parking-slots?siteId=${siteId}`);
      const pkList = pkRes.data?.data || pkRes.data || [];
      setParkingSlots(Array.isArray(pkList) ? pkList : []);

      // 5. Unit Configurations Master
      try {
        const utRes = await axios.get("/realty/setup/unit-types");
        const utList = utRes.data?.data || utRes.data || [];
        setUnitTypes(Array.isArray(utList) ? utList : []);
      } catch (e) {
        console.error("Failed to load unit types", e);
      }

      // 6. Active Price List & Revision / Audit History
      try {
        const [plRes, histRes] = await Promise.all([
          axios.get(`/realty/setup/price-list?siteId=${siteId}`),
          axios.get(`/realty/setup/price-list/history?siteId=${siteId}`),
        ]);
        const plData = plRes.data?.data ?? plRes.data ?? null;
        setActivePriceList(plData);
        if (plData) {
          setPriceListForm({
            baseRate: Number(plData.baseRate) || 26250,
            floorRiseRate: Number(plData.floorRiseRate) || 50,
            floorRiseFromFloor: Number(plData.floorRiseFromFloor) || 4,
            parkingPrice: Number(plData.parkingPrice) || 500000,
            parkingType: plData.parkingType || "stilt",
            parkingGstPct: Number(plData.parkingGstPct) ?? 5,
            effectiveFrom: plData.effectiveFrom
              ? new Date(plData.effectiveFrom).toISOString().split("T")[0]
              : new Date().toISOString().split("T")[0],
            reason: "",
            applyToAvailableUnits: false,
          });
        }
        const hData = histRes.data?.data ?? histRes.data ?? { revisions: [], auditLogs: [] };
        setPriceHistory({
          revisions: Array.isArray(hData.revisions) ? hData.revisions : [],
          auditLogs: Array.isArray(hData.auditLogs) ? hData.auditLogs : [],
        });
      } catch (e) {
        console.error("Failed to load price list & history", e);
      }
    } catch (err) {
      console.error("Error loading setup data", err);
    } finally {
      setLoading(false);
    }
  };

  const handleSavePriceList = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSiteId) return;
    setSavingPriceList(true);
    setPriceListNotice(null);
    try {
      await axios.post("/realty/setup/price-list", {
        siteId: selectedSiteId,
        ...priceListForm,
      });
      setPriceListNotice(
        priceListForm.applyToAvailableUnits
          ? "Price list revision saved, history recorded, and available units updated."
          : "Price list revision saved and history recorded.",
      );
      setTimeout(() => setPriceListNotice(null), 5000);
      await loadSiteSetupData(selectedSiteId);
    } catch (err: any) {
      alert(`Save failed: ${err.response?.data?.message || err.message}`);
    } finally {
      setSavingPriceList(false);
    }
  };

  // ── SAVE PROJECT SETTINGS & BRANDING ─────────────────────────────────────
  const handleSaveSettings = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!selectedSiteId) return;
    setSavingSettings(true);
    setSettingsSuccessNotice(null);
    try {
      const payload = {
        siteId: selectedSiteId,
        ...settingsData,
        imagesJson: JSON.stringify(projectImages),
        launchDate: settingsData.launchDate ? settingsData.launchDate : null,
        possessionDate: settingsData.possessionDate ? settingsData.possessionDate : null,
      };
      await axios.post("/realty/setup/project-settings", payload);
      try {
        const rawMap = localStorage.getItem("builderp_realty_site_logos_map");
        const logosMap = rawMap ? JSON.parse(rawMap) : {};
        if (settingsData.logoUrl && settingsData.logoUrl.trim()) {
          logosMap[String(selectedSiteId)] = settingsData.logoUrl.trim();
          localStorage.setItem("builderp_realty_selected_site_logo", settingsData.logoUrl.trim());
        } else {
          delete logosMap[String(selectedSiteId)];
          localStorage.removeItem("builderp_realty_selected_site_logo");
        }
        localStorage.setItem("builderp_realty_site_logos_map", JSON.stringify(logosMap));

        const rawDetailsMap = localStorage.getItem("builderp_realty_site_details_map");
        const detailsMap = rawDetailsMap ? JSON.parse(rawDetailsMap) : {};
        const fullSiteAddress = [currentSite?.address, currentSite?.city, currentSite?.pincode].filter(Boolean).join(", ");
        const updatedDetails = {
          id: selectedSiteId,
          siteId: selectedSiteId,
          siteName: currentSite?.name,
          name: settingsData.companyName.trim() || currentSite?.name || currentSite?.companyName || undefined,
          legalName: settingsData.companyName.trim() || currentSite?.name || currentSite?.companyName || undefined,
          address: settingsData.address.trim() || fullSiteAddress || undefined,
          phone: settingsData.phone.trim() || undefined,
          email: settingsData.email.trim() || undefined,
          cin: settingsData.cin.trim().toUpperCase() || undefined,
          gstin: settingsData.gstin.trim().toUpperCase() || undefined,
          pan: settingsData.pan.trim().toUpperCase() || undefined,
          reraNo: settingsData.reraNo.trim() || undefined,
          logoUrl: settingsData.logoUrl.trim() || null,
        };
        detailsMap[String(selectedSiteId)] = updatedDetails;
        localStorage.setItem("builderp_realty_site_details_map", JSON.stringify(detailsMap));
        localStorage.setItem("builderp_realty_selected_site_data", JSON.stringify(updatedDetails));
      } catch {}
      setSettingsSuccessNotice("Project compliance, statutory parameters, and branding saved successfully!");
      setTimeout(() => setSettingsSuccessNotice(null), 5000);
    } catch (err: any) {
      console.error("Failed to save settings", err);
      alert(err.response?.data?.message || err.response?.data?.error?.message || "Failed to save project settings.");
    } finally {
      setSavingSettings(false);
    }
  };

  // Add gallery image
  const handleAddProjectImage = () => {
    if (!newImageUrl.trim()) return;
    const updated = [...projectImages, newImageUrl.trim()];
    setProjectImages(updated);
    setNewImageUrl("");
  };

  const handleRemoveProjectImage = (index: number) => {
    const updated = projectImages.filter((_, i) => i !== index);
    setProjectImages(updated);
  };

  const readImageAsDataUrl = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      if (file.size > 3 * 1024 * 1024) {
        reject(new Error(`"${file.name}" exceeds the 3 MB per-image limit.`));
        return;
      }
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(new Error(`Failed to read "${file.name}".`));
      reader.readAsDataURL(file);
    });

  const handleUploadLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const dataUrl = await readImageAsDataUrl(file);
      setSettingsData((prev) => ({ ...prev, logoUrl: dataUrl }));
    } catch (err: any) {
      alert(err?.message || "Failed to upload project logo.");
    }
  };

  const handleUploadBanner = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const dataUrl = await readImageAsDataUrl(file);
      setSettingsData((prev) => ({ ...prev, bannerUrl: dataUrl }));
    } catch (err: any) {
      alert(err?.message || "Failed to upload banner image.");
    }
  };

  const handleUploadGalleryImages = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (files.length === 0) return;
    try {
      const dataUrls = await Promise.all(files.map(readImageAsDataUrl));
      setProjectImages((prev) => [...prev, ...dataUrls]);
    } catch (err: any) {
      alert(err?.message || "Failed to upload gallery image(s).");
    }
  };

  // ── BULK STRUCTURE GENERATOR ─────────────────────────────────────────────
  const handleCreateBulkStructure = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSiteId) return;
    setGeneratingStructure(true);
    try {
      await axios.post("/realty/setup/bulk-structure", {
        siteId: selectedSiteId,
        ...structureForm,
      });
      setBulkStructureModalOpen(false);
      await loadSiteSetupData(selectedSiteId);
      alert("✅ Phase, Wing, and Floors generated successfully!");
    } catch (err: any) {
      console.error("Failed to generate structure", err);
      alert(err.response?.data?.message || "Failed to generate structure.");
    } finally {
      setGeneratingStructure(false);
    }
  };

  // ── WING ADD & EDIT & DELETE ─────────────────────────────────────────────
  const openAddWingModal = () => {
    setEditingWing(null);
    setWingForm({
      phaseId: phases[0]?.id || 0,
      newPhaseName: "",
      name: "",
      totalFloors: 15,
      groundFloor: true,
      generateFloors: true,
    });
    setWingModalOpen(true);
  };

  const openEditWingModal = (w: WingItem) => {
    setEditingWing(w);
    setWingForm({
      phaseId: w.phaseId,
      newPhaseName: "",
      name: w.name,
      totalFloors: w.totalFloors,
      groundFloor: true,
      generateFloors: false,
    });
    setWingModalOpen(true);
  };

  const handleSaveWing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSiteId) return;
    setSavingWing(true);
    try {
      if (editingWing) {
        await axios.patch(`/realty/setup/wings/${editingWing.id}`, {
          name: wingForm.name,
          totalFloors: wingForm.totalFloors,
        });
        alert("✅ Wing updated successfully!");
      } else {
        let phaseIdToUse = wingForm.phaseId;
        if (!phaseIdToUse && wingForm.newPhaseName) {
          const pRes = await axios.post("/realty/setup/phases", {
            siteId: selectedSiteId,
            name: wingForm.newPhaseName,
          });
          phaseIdToUse = pRes.data?.data?.id || pRes.data?.id;
        }
        if (!phaseIdToUse) {
          alert("Please select or enter a Phase name.");
          setSavingWing(false);
          return;
        }
        await axios.post("/realty/setup/wings", {
          phaseId: phaseIdToUse,
          name: wingForm.name,
          totalFloors: wingForm.totalFloors,
          groundFloor: wingForm.groundFloor,
          generateFloors: wingForm.generateFloors,
        });
        alert("✅ Wing created successfully!");
      }
      setWingModalOpen(false);
      await loadSiteSetupData(selectedSiteId);
    } catch (err: any) {
      console.error("Failed to save wing", err);
      alert(err.response?.data?.message || "Failed to save wing.");
    } finally {
      setSavingWing(false);
    }
  };

  const handleDeleteWing = async (w: WingItem) => {
    if (!window.confirm(`Are you sure you want to delete wing "${w.name}"?`)) return;
    try {
      await axios.delete(`/realty/setup/wings/${w.id}`);
      alert(`✅ Wing "${w.name}" deleted successfully!`);
      if (selectedSiteId) await loadSiteSetupData(selectedSiteId);
    } catch (err: any) {
      console.error("Failed to delete wing", err);
      alert(err.response?.data?.message || "Failed to delete wing.");
    }
  };

  // ── UNIT CONFIGURATIONS (TYPOLOGIES) ─────────────────────────────────────
  const openAddUnitTypeModal = () => {
    setEditingUnitType(null);
    setUnitTypeForm({ code: "", name: "", category: "RES", defaultCarpetArea: 650 });
    setUnitTypeModalOpen(true);
  };

  const openEditUnitTypeModal = (ut: UnitTypeItem) => {
    setEditingUnitType(ut);
    setUnitTypeForm({
      code: ut.code,
      name: ut.name,
      category: ut.category,
      defaultCarpetArea: Number(ut.defaultCarpetArea) || 650,
    });
    setUnitTypeModalOpen(true);
  };

  const handleSaveUnitType = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingUnitType(true);
    try {
      if (editingUnitType) {
        await axios.patch(`/realty/setup/unit-types/${editingUnitType.id}`, unitTypeForm);
        alert("✅ Unit configuration updated successfully!");
      } else {
        await axios.post("/realty/setup/unit-types", unitTypeForm);
        alert("✅ Unit configuration created successfully!");
      }
      setUnitTypeModalOpen(false);
      const utRes = await axios.get("/realty/setup/unit-types");
      const utList = utRes.data?.data || utRes.data || [];
      setUnitTypes(Array.isArray(utList) ? utList : []);
    } catch (err: any) {
      console.error("Failed to save unit configuration", err);
      alert(err.response?.data?.message || "Failed to save unit configuration");
    } finally {
      setSavingUnitType(false);
    }
  };

  const handleDeleteUnitType = async (ut: UnitTypeItem) => {
    if (!window.confirm(`Delete configuration "${ut.code}"?`)) return;
    try {
      await axios.delete(`/realty/setup/unit-types/${ut.id}`);
      alert("✅ Configuration deleted!");
      const utRes = await axios.get("/realty/setup/unit-types");
      const utList = utRes.data?.data || utRes.data || [];
      setUnitTypes(Array.isArray(utList) ? utList : []);
    } catch (err: any) {
      console.error("Failed to delete unit configuration", err);
      alert(err.response?.data?.message || "Failed to delete configuration");
    }
  };

  // ── UNITS MANAGEMENT ─────────────────────────────────────────────────────
  const openAddUnitModal = () => {
    setEditingUnit(null);
    const firstWing = wings[0];
    const wingFloors = floors.filter((f) => f.wingId === firstWing?.id);
    setUnitForm({
      wingId: firstWing?.id || 0,
      floorId: wingFloors[0]?.id || 0,
      unitNo: "",
      unitTypeId: unitTypes[0]?.id || 0,
      carpetArea: unitTypes[0]?.defaultCarpetArea ? Number(unitTypes[0].defaultCarpetArea) : 650,
      balconyArea: 50,
      saleableArea: 900,
      facing: "East",
      baseRate: 26000,
      floorRiseRate: 50,
      plcAmount: 0,
      status: "available",
    });
    setUnitModalOpen(true);
  };

  const openEditUnitModal = (u: UnitItem) => {
    setEditingUnit(u);
    setUnitForm({
      wingId: u.wingId,
      floorId: u.floorId,
      unitNo: u.unitNo,
      unitTypeId: u.unitTypeId,
      carpetArea: Number(u.carpetArea) || 650,
      balconyArea: Number(u.balconyArea) || 0,
      saleableArea: Number(u.saleableArea) || 900,
      facing: u.facing || "East",
      baseRate: Number(u.baseRate) || 26000,
      floorRiseRate: Number(u.floorRiseRate) || 0,
      plcAmount: Number(u.plcAmount) || 0,
      status: u.status,
    });
    setUnitModalOpen(true);
  };

  const handleSaveUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSiteId) return;
    setSavingUnit(true);
    try {
      if (editingUnit) {
        await axios.patch(`/realty/setup/units/${editingUnit.id}`, {
          unitNo: unitForm.unitNo,
          unitTypeId: unitForm.unitTypeId,
          floorId: unitForm.floorId,
          wingId: unitForm.wingId,
          carpetArea: unitForm.carpetArea,
          balconyArea: unitForm.balconyArea,
          saleableArea: unitForm.saleableArea,
          facing: unitForm.facing,
          baseRate: unitForm.baseRate,
          floorRiseRate: unitForm.floorRiseRate,
          plcAmount: unitForm.plcAmount,
          status: unitForm.status,
        });
        alert("✅ Unit updated successfully!");
      } else {
        await axios.post("/realty/setup/units", {
          siteId: selectedSiteId,
          wingId: unitForm.wingId,
          floorId: unitForm.floorId,
          unitNo: unitForm.unitNo,
          unitTypeId: unitForm.unitTypeId,
          carpetArea: String(unitForm.carpetArea),
          balconyArea: String(unitForm.balconyArea),
          saleableArea: String(unitForm.saleableArea),
          facing: unitForm.facing,
          baseRate: String(unitForm.baseRate),
          floorRiseRate: String(unitForm.floorRiseRate),
          plcAmount: String(unitForm.plcAmount),
          status: unitForm.status,
        });
        alert("✅ Unit created successfully!");
      }
      setUnitModalOpen(false);
      await loadSiteSetupData(selectedSiteId);
    } catch (err: any) {
      console.error("Failed to save unit", err);
      alert(err.response?.data?.message || "Failed to save unit.");
    } finally {
      setSavingUnit(false);
    }
  };

  const handleDeleteUnit = async (u: UnitItem) => {
    if (!window.confirm(`Delete unit "${u.unitNo}"?`)) return;
    try {
      await axios.delete(`/realty/setup/units/${u.id}`);
      alert(`✅ Unit "${u.unitNo}" deleted!`);
      if (selectedSiteId) await loadSiteSetupData(selectedSiteId);
    } catch (err: any) {
      console.error("Failed to delete unit", err);
      alert(err.response?.data?.message || "Failed to delete unit.");
    }
  };

  const handleBulkGenerateUnits = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSiteId) return;
    const effectiveWingId = bulkUnitsForm.wingId || (wings[0]?.id || 0);
    if (!effectiveWingId) {
      alert("Please select a target wing.");
      return;
    }

    const validConfigs = bulkUnitsForm.configs
      .map((cfg) => ({
        ...cfg,
        unitTypeId: cfg.unitTypeId || (unitTypes[0]?.id || 0),
      }))
      .filter((cfg) => cfg.unitTypeId > 0 && cfg.count > 0);

    if (validConfigs.length === 0) {
      alert("Please add at least one valid unit configuration with count > 0.");
      return;
    }

    setGeneratingUnits(true);
    try {
      const targetWingFloors = floors
        .filter(
          (f) =>
            f.wingId === effectiveWingId &&
            f.levelNo >= bulkUnitsForm.startFloor &&
            f.levelNo <= bulkUnitsForm.endFloor
        )
        .sort((a, b) => a.levelNo - b.levelNo);

      if (targetWingFloors.length === 0) {
        alert("No floors found for the selected range in this wing. Please check the floor configuration.");
        setGeneratingUnits(false);
        return;
      }

      const generatedList = [];
      for (const floor of targetWingFloors) {
        let unitSeq = 1;
        for (const cfg of validConfigs) {
          for (let i = 0; i < cfg.count; i++) {
            const padNum = String(unitSeq).padStart(2, "0");
            const unitNo = `${floor.levelNo}${padNum}`;
            generatedList.push({
              floorId: floor.id,
              unitNo,
              unitTypeId: cfg.unitTypeId,
              carpetArea: cfg.carpetArea,
              balconyArea: cfg.balconyArea,
              saleableArea: Math.round(cfg.carpetArea * 1.35),
              facing: cfg.facing,
              baseRate: cfg.baseRate,
              floorRiseRate: bulkUnitsForm.floorRiseRate * floor.levelNo,
              plcAmount: bulkUnitsForm.plcAmount,
            });
            unitSeq++;
          }
        }
      }

      const res = await axios.post("/realty/setup/bulk-generate-units", {
        siteId: selectedSiteId,
        wingId: effectiveWingId,
        units: generatedList,
      });

      const createdCount = res.data?.data?.count ?? res.data?.count ?? generatedList.length;
      const skippedCount = res.data?.data?.skipped ?? res.data?.skipped ?? 0;

      setBulkUnitsModalOpen(false);
      await loadSiteSetupData(selectedSiteId);
      alert(
        skippedCount > 0
          ? `✅ Generated ${createdCount} new units (${skippedCount} existing units skipped).`
          : `✅ Successfully generated ${createdCount} units!`
      );
    } catch (err: any) {
      console.error("Failed to bulk generate units", err);
      alert(err.response?.data?.message || "Failed to generate units.");
    } finally {
      setGeneratingUnits(false);
    }
  };

  // ── PARKING SLOTS MANAGEMENT ─────────────────────────────────────────────
  const openAddParkingModal = () => {
    setEditingParkingSlot(null);
    setParkingSlotForm({
      slotNo: "",
      type: "stilt",
      price: 500000,
      status: "available",
    });
    setParkingSlotModalOpen(true);
  };

  const openEditParkingModal = (pk: ParkingSlotItem) => {
    setEditingParkingSlot(pk);
    setParkingSlotForm({
      slotNo: pk.slotNo,
      type: pk.type as any,
      price: Number(pk.price) || 500000,
      status: pk.status as any,
    });
    setParkingSlotModalOpen(true);
  };

  const handleSaveParkingSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSiteId) return;
    setSavingParkingSlot(true);
    try {
      if (editingParkingSlot) {
        await axios.patch(`/realty/setup/parking-slots/${editingParkingSlot.id}`, {
          slotNo: parkingSlotForm.slotNo,
          type: parkingSlotForm.type,
          price: parkingSlotForm.price,
          status: parkingSlotForm.status,
        });
        alert("✅ Parking bay updated successfully!");
      } else {
        await axios.post("/realty/setup/parking-slots", {
          siteId: selectedSiteId,
          slotNo: parkingSlotForm.slotNo,
          type: parkingSlotForm.type,
          price: parkingSlotForm.price,
        });
        alert("✅ Parking bay created successfully!");
      }
      setParkingSlotModalOpen(false);
      await loadSiteSetupData(selectedSiteId);
    } catch (err: any) {
      console.error("Failed to save parking slot", err);
      alert(err.response?.data?.message || "Failed to save parking slot.");
    } finally {
      setSavingParkingSlot(false);
    }
  };

  const handleDeleteParkingSlot = async (pk: ParkingSlotItem) => {
    if (!window.confirm(`Delete parking bay "${pk.slotNo}"?`)) return;
    try {
      await axios.delete(`/realty/setup/parking-slots/${pk.id}`);
      alert(`✅ Parking bay "${pk.slotNo}" deleted!`);
      if (selectedSiteId) await loadSiteSetupData(selectedSiteId);
    } catch (err: any) {
      console.error("Failed to delete parking slot", err);
      alert(err.response?.data?.message || "Failed to delete parking slot.");
    }
  };

  const handleDeleteAllParking = async () => {
    if (!selectedSiteId || parkingSlots.length === 0) return;
    const bookedCount = parkingSlots.filter((p) => p.status === "booked").length;
    if (bookedCount > 0) {
      alert(`Cannot delete all parking bays because ${bookedCount} bay(s) are currently booked.`);
      return;
    }
    if (
      !window.confirm(
        `Delete ALL ${parkingSlots.length} parking bay(s) for "${currentSite?.name || "this project"}"?\n\nThis action cannot be undone.`
      )
    ) {
      return;
    }
    setDeletingAllParking(true);
    try {
      const res = await axios.delete(`/realty/setup/parking-slots/site/${selectedSiteId}`);
      await loadSiteSetupData(selectedSiteId);
      alert(`✅ ${res.data?.message || "All parking bays deleted for this project."}`);
    } catch (err: any) {
      console.error("Failed to delete all parking slots", err);
      alert(err.response?.data?.message || "Failed to delete all parking bays.");
    } finally {
      setDeletingAllParking(false);
    }
  };

  const openBatchParkingModal = (replaceExisting = false) => {
    setParkingBatchForm((prev) => ({
      ...prev,
      replaceExisting,
    }));
    setParkingBatchModalOpen(true);
  };

  const handleBatchGenerateParking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSiteId) return;
    if (parkingBatchForm.replaceExisting && parkingSlots.length > 0) {
      if (
        !window.confirm(
          `This will delete all ${parkingSlots.length} existing parking bay(s) for "${currentSite?.name || "this project"}" and generate new ones. Continue?`
        )
      ) {
        return;
      }
    }
    setGeneratingParking(true);
    try {
      await axios.post("/realty/setup/bulk-parking-slots", {
        siteId: selectedSiteId,
        ...parkingBatchForm,
      });
      setParkingBatchModalOpen(false);
      await loadSiteSetupData(selectedSiteId);
      alert(
        parkingBatchForm.replaceExisting
          ? "✅ Existing parking bays cleared and new bays regenerated successfully!"
          : "✅ Parking bays created successfully!"
      );
    } catch (err: any) {
      console.error("Failed to generate parking", err);
      alert(err.response?.data?.message || "Failed to generate parking slots.");
    } finally {
      setGeneratingParking(false);
    }
  };

  // ── CSV EXPORT HELPERS FOR SHARING ───────────────────────────────────────
  const exportUnitsToCSV = () => {
    if (!units.length) {
      alert("No units to export for this site.");
      return;
    }
    const headers = [
      "Unit No",
      "Wing",
      "Floor",
      "Typology",
      "Carpet Area (sq ft)",
      "Balcony Area (sq ft)",
      "Saleable Area (sq ft)",
      "Base Rate (₹)",
      "Floor Rise (₹)",
      "PLC (₹)",
      "Facing",
      "Status",
    ];
    const rows = units.map((u) => {
      const wingName = wings.find((w) => w.id === u.wingId)?.name || "—";
      const floorName = floors.find((f) => f.id === u.floorId)?.name || "—";
      const typeCode = unitTypes.find((ut) => ut.id === u.unitTypeId)?.code || "—";
      return [
        u.unitNo,
        wingName,
        floorName,
        typeCode,
        u.carpetArea || "—",
        u.balconyArea || "0",
        u.saleableArea || "—",
        u.baseRate || "0",
        u.floorRiseRate || "0",
        u.plcAmount || "0",
        u.facing || "—",
        u.status,
      ].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",");
    });

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows].join("\n");
    const link = document.createElement("a");
    link.setAttribute("href", encodeURI(csvContent));
    link.setAttribute("download", `${currentSite?.code || "Project"}_Units_Inventory_${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const exportParkingToCSV = () => {
    if (!parkingSlots.length) {
      alert("No parking bays to export for this site.");
      return;
    }
    const headers = ["Slot No", "Bay Type", "Price (₹)", "Status"];
    const rows = parkingSlots.map((pk) => {
      return [pk.slotNo, pk.type, pk.price, pk.status].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",");
    });
    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows].join("\n");
    const link = document.createElement("a");
    link.setAttribute("href", encodeURI(csvContent));
    link.setAttribute("download", `${currentSite?.code || "Project"}_Parking_Bays_${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // ── FILTERED DATA ────────────────────────────────────────────────────────
  const filteredUnits = useMemo(() => {
    return units.filter((u) => {
      if (unitWingFilter !== "all" && String(u.wingId) !== unitWingFilter) return false;
      if (unitStatusFilter !== "all" && u.status !== unitStatusFilter) return false;
      if (unitSearch.trim()) {
        const query = unitSearch.toLowerCase();
        const wingName = wings.find((w) => w.id === u.wingId)?.name.toLowerCase() || "";
        return u.unitNo.toLowerCase().includes(query) || wingName.includes(query);
      }
      return true;
    });
  }, [units, unitWingFilter, unitStatusFilter, unitSearch, wings]);

  const paginatedUnits = useMemo(() => {
    const start = (unitPage - 1) * unitsPerPage;
    return filteredUnits.slice(start, start + unitsPerPage);
  }, [filteredUnits, unitPage]);

  const totalUnitPages = Math.ceil(filteredUnits.length / unitsPerPage) || 1;

  const filteredParking = useMemo(() => {
    return parkingSlots.filter((pk) => {
      if (parkingTypeFilter !== "all" && pk.type !== parkingTypeFilter) return false;
      if (parkingStatusFilter !== "all" && pk.status !== parkingStatusFilter) return false;
      if (parkingSearch.trim()) {
        return pk.slotNo.toLowerCase().includes(parkingSearch.toLowerCase());
      }
      return true;
    });
  }, [parkingSlots, parkingTypeFilter, parkingStatusFilter, parkingSearch]);

  const filteredUnitTypes = useMemo(() => {
    if (!unitTypeSearch.trim()) return unitTypes;
    const q = unitTypeSearch.toLowerCase();
    return unitTypes.filter((ut) => ut.code.toLowerCase().includes(q) || ut.name.toLowerCase().includes(q));
  }, [unitTypes, unitTypeSearch]);

  const filteredSitesForModal = useMemo(() => {
    let list = sites;
    if (switcherCompanyFilter !== "all") {
      list = list.filter((s) => s.companyId === switcherCompanyFilter);
    }
    if (projectSearchQuery.trim()) {
      const q = projectSearchQuery.toLowerCase();
      list = list.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.code.toLowerCase().includes(q) ||
          (s.companyName && s.companyName.toLowerCase().includes(q))
      );
    }
    return list;
  }, [sites, switcherCompanyFilter, projectSearchQuery]);

  return (
    <Page title="Project Setup Wizard">
      <div className="space-y-6 pb-20">
        
        {/* TOP BAR: Breadcrumb & Switcher Pill */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b pb-4 dark:border-dark-700">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-primary-600 dark:text-primary-400 uppercase tracking-wider">
              <span>Realty Sales Suite</span>
              <span>/</span>
              <span>Project Configuration</span>
            </div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-dark-100 mt-0.5">
              Project Master Setup &amp; Inventory Engine
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <CompanySiteSelector
              companies={companies}
              filteredSites={filteredSites}
              selectedCompanyId={selectedCompanyId}
              selectedSiteId={selectedSiteId}
              onCompanyChange={setSelectedCompanyId}
              onSiteChange={setSelectedSiteId}
              allowAllCompanies={true}
              allowAllSites={false}
            />
          </div>
        </div>

        {/* ── HIGHLIGHTED PROJECT HERO SHOWCASE CARD (WITH BANNER & BRANDING) ──────── */}
        <div className="relative overflow-hidden rounded-3xl border border-slate-200/80 dark:border-dark-700 shadow-md">
          {/* Banner Image or Gradient Background */}
          {settingsData.bannerUrl ? (
            <div className="absolute inset-0 z-0">
              <img
                src={settingsData.bannerUrl}
                alt={currentSite?.name || "Project Banner"}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-900/80 to-slate-950/70 backdrop-blur-[2px]" />
            </div>
          ) : (
            <div className="absolute inset-0 z-0 bg-gradient-to-r from-slate-900 via-primary-950 to-slate-900" />
          )}

          {/* Hero Content */}
          <div className="relative z-10 p-6 sm:p-8 text-white space-y-4">
            <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
              <div className="space-y-2 max-w-2xl">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase tracking-wider bg-primary-500/30 text-primary-300 border border-primary-400/40 font-mono">
                    {currentSite?.code || "PROJECT"}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    {currentSite?.status || "Active Site"}
                  </span>
                  {currentSite?.city && (
                    <span className="flex items-center gap-1 text-xs text-slate-300">
                      <MapPinIcon className="size-3.5 text-slate-400" />
                      {currentSite.city}
                    </span>
                  )}
                </div>

                {/* HIGHLIGHTED ACTIVE PROJECT NAME */}
                <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-white drop-shadow-sm">
                  {currentSite?.name || "Select a Project Site"}
                </h2>

                {currentSite?.address && (
                  <p className="text-xs text-slate-300 line-clamp-1">
                    {currentSite.address}
                  </p>
                )}

                {/* Compliance & Possession Badges */}
                <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-slate-200">
                  <div className="flex items-center gap-1.5 bg-black/30 px-3 py-1 rounded-xl border border-white/10 font-mono">
                    <ShieldCheckIcon className="size-4 text-emerald-400" />
                    <span className="text-slate-400 text-[11px]">RERA:</span>
                    <span className="font-bold">{settingsData.reraNo || "Pending / Not Configured"}</span>
                  </div>

                  {settingsData.possessionDate && (
                    <div className="flex items-center gap-1.5 bg-black/30 px-3 py-1 rounded-xl border border-white/10">
                      <CalendarDaysIcon className="size-4 text-amber-400" />
                      <span className="text-slate-400 text-[11px]">Target Possession:</span>
                      <span className="font-bold">{settingsData.possessionDate}</span>
                    </div>
                  )}

                  {settingsData.brochureUrl && (
                    <a
                      href={settingsData.brochureUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-1.5 bg-primary-600/50 hover:bg-primary-600/80 px-3 py-1 rounded-xl border border-primary-400/40 font-semibold transition"
                    >
                      <DocumentArrowDownIcon className="size-4" />
                      Download Brochure
                    </a>
                  )}
                </div>
              </div>
            </div>

            {/* Quick Metrics Bar across bottom of Hero */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3 border-t border-white/15 text-xs">
              <div className="bg-black/25 px-3 py-2 rounded-xl backdrop-blur-xs">
                <span className="text-slate-400 block text-[11px]">Total Towers / Wings</span>
                <span className="text-base font-bold text-white">{wings.length} Wings</span>
              </div>
              <div className="bg-black/25 px-3 py-2 rounded-xl backdrop-blur-xs">
                <span className="text-slate-400 block text-[11px]">Inventory Units</span>
                <span className="text-base font-bold text-white">
                  {units.length} <span className="text-xs text-emerald-400 font-normal">({units.filter((u) => u.status === "available").length} Avail)</span>
                </span>
              </div>
              <div className="bg-black/25 px-3 py-2 rounded-xl backdrop-blur-xs">
                <span className="text-slate-400 block text-[11px]">Parking Slots</span>
                <span className="text-base font-bold text-white">{parkingSlots.length} Bays</span>
              </div>
              <div className="bg-black/25 px-3 py-2 rounded-xl backdrop-blur-xs">
                <span className="text-slate-400 block text-[11px]">Unit Typologies</span>
                <span className="text-base font-bold text-white">{unitTypes.length} Configs</span>
              </div>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-2 border-b border-slate-200 dark:border-dark-700 overflow-x-auto">
          {[
            { id: "params", label: "Project & Tax Parameters", icon: BuildingOfficeIcon, count: null },
            { id: "media", label: "Banner & Gallery Images", icon: PhotoIcon, count: (settingsData.bannerUrl ? 1 : 0) + projectImages.length },
            { id: "structure", label: "Wings & Floors", icon: Squares2X2Icon, count: wings.length },
            { id: "unitTypes", label: "Unit Typologies", icon: TagIcon, count: unitTypes.length },
            { id: "units", label: "Units Inventory", icon: Squares2X2Icon, count: units.length },
            { id: "parking", label: "Parking Bays", icon: TruckIcon, count: parkingSlots.length },
            { id: "pricing", label: "Price List & History", icon: CurrencyRupeeIcon, count: priceHistory.revisions.length },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition-all whitespace-nowrap ${
                  isActive
                    ? "border-primary-600 text-primary-600 dark:border-primary-400 dark:text-primary-400"
                    : "border-transparent text-slate-500 hover:text-slate-800 dark:text-dark-400 dark:hover:text-dark-200"
                }`}
              >
                <Icon className="size-4" />
                {tab.label}
                {tab.count !== null && (
                  <span
                    className={`ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                      isActive
                        ? "bg-primary-100 text-primary-700 dark:bg-primary-900/50 dark:text-primary-300"
                        : "bg-slate-100 text-slate-600 dark:bg-dark-700 dark:text-dark-300"
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* FULL LOADER ON PROJECT CHANGE OR INITIAL MOUNT */}
        {loading ? (
          <Card className="p-16 flex flex-col items-center justify-center space-y-4 text-center">
            <Spinner color="primary" className="size-10" />
            <div>
              <h3 className="text-base font-bold text-slate-800 dark:text-dark-100">
                Switching Project &amp; Loading Configuration...
              </h3>
              <p className="text-xs text-slate-500 dark:text-dark-400 mt-1 max-w-sm mx-auto">
                Fetching RERA parameters, wings, floor elevations, units inventory, and parking bays for{" "}
                <span className="font-semibold text-slate-700 dark:text-dark-200">{currentSite?.name || "selected site"}</span>.
              </p>
            </div>
          </Card>
        ) : (
          <>
            {/* TAB 1: PARAMS */}
            {activeTab === "params" && (
              <Card className="p-6">
                <form onSubmit={handleSaveSettings} className="space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b pb-4 dark:border-dark-700">
                    <div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-dark-100">
                        RERA Compliance, Statutory Tax &amp; Calculation Rules
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-dark-400">
                        These rates drive all auto-generated cost sheets, demands, receipts, and stamp duty calculations for {currentSite?.name}.
                      </p>
                    </div>
                    {settingsSuccessNotice && (
                      <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800">
                        <CheckCircleIcon className="size-4" />
                        {settingsSuccessNotice}
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl border border-slate-200 dark:border-dark-700 bg-slate-50/70 dark:bg-dark-800/40 p-4 space-y-4">
                    <div>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-dark-100">
                        Project Letterhead &amp; Statutory Details
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-dark-400">
                        Name, address, phone, CIN, GSTIN, and PAN displayed on all customer letters, notices, and documents for {currentSite?.name}.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">
                          Project / Entity Name (for Letters)
                        </label>
                        <input
                          type="text"
                          value={settingsData.companyName}
                          onChange={(e) => setSettingsData({ ...settingsData, companyName: e.target.value })}
                          placeholder={currentSite?.name || "e.g. Kings Builders & Developers"}
                          className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3.5 py-2 text-sm"
                        />
                      </div>

                      <div>
                        <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">
                          Phone Number
                        </label>
                        <input
                          type="text"
                          value={settingsData.phone}
                          onChange={(e) => setSettingsData({ ...settingsData, phone: e.target.value })}
                          placeholder="e.g. +91 22 6123 4567"
                          className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3.5 py-2 text-sm"
                        />
                      </div>

                      <div>
                        <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">
                          Email Address
                        </label>
                        <input
                          type="email"
                          value={settingsData.email}
                          onChange={(e) => setSettingsData({ ...settingsData, email: e.target.value })}
                          placeholder="e.g. sales@project.com"
                          className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3.5 py-2 text-sm"
                        />
                      </div>

                      <div className="md:col-span-3">
                        <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">
                          Project / Office Address
                        </label>
                        <input
                          type="text"
                          value={settingsData.address}
                          onChange={(e) => setSettingsData({ ...settingsData, address: e.target.value })}
                          placeholder={[currentSite?.address, currentSite?.city, currentSite?.pincode].filter(Boolean).join(", ") || "Full project or office address"}
                          className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3.5 py-2 text-sm"
                        />
                      </div>

                      <div>
                        <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">
                          CIN
                        </label>
                        <input
                          type="text"
                          value={settingsData.cin}
                          onChange={(e) => setSettingsData({ ...settingsData, cin: e.target.value.toUpperCase() })}
                          placeholder="e.g. U45200MH2012PTC234567"
                          className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3.5 py-2 text-sm font-mono uppercase"
                        />
                      </div>

                      <div>
                        <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">
                          GSTIN
                        </label>
                        <input
                          type="text"
                          value={settingsData.gstin}
                          onChange={(e) => setSettingsData({ ...settingsData, gstin: e.target.value.toUpperCase() })}
                          placeholder="e.g. 27AABCK3333C1Z3"
                          className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3.5 py-2 text-sm font-mono uppercase"
                        />
                      </div>

                      <div>
                        <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">
                          PAN
                        </label>
                        <input
                          type="text"
                          value={settingsData.pan}
                          onChange={(e) => setSettingsData({ ...settingsData, pan: e.target.value.toUpperCase() })}
                          placeholder="e.g. AABCK3333C"
                          className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3.5 py-2 text-sm font-mono uppercase"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div>
                      <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">
                        MahaRERA Registration No.
                      </label>
                      <input
                        type="text"
                        value={settingsData.reraNo}
                        onChange={(e) => setSettingsData({ ...settingsData, reraNo: e.target.value })}
                        placeholder="e.g. P51800028471"
                        className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3.5 py-2 text-sm font-mono"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">
                        Official Launch Date
                      </label>
                      <input
                        type="date"
                        value={settingsData.launchDate}
                        onChange={(e) => setSettingsData({ ...settingsData, launchDate: e.target.value })}
                        className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3.5 py-2 text-sm"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">
                        Target Possession Date
                      </label>
                      <input
                        type="date"
                        value={settingsData.possessionDate}
                        onChange={(e) => setSettingsData({ ...settingsData, possessionDate: e.target.value })}
                        className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3.5 py-2 text-sm"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">
                        Stamp Duty (%)
                      </label>
                      <input
                        type="number"
                        step="0.0001"
                        value={settingsData.stampDutyPct}
                        onChange={(e) => setSettingsData({ ...settingsData, stampDutyPct: e.target.value })}
                        className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3.5 py-2 text-sm font-mono"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">
                        Metro Cess (%)
                      </label>
                      <input
                        type="number"
                        step="0.0001"
                        value={settingsData.metroCessPct}
                        onChange={(e) => setSettingsData({ ...settingsData, metroCessPct: e.target.value })}
                        className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3.5 py-2 text-sm font-mono"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">
                        Registration Cap (₹ Max)
                      </label>
                      <input
                        type="number"
                        value={settingsData.registrationCap}
                        onChange={(e) => setSettingsData({ ...settingsData, registrationCap: e.target.value })}
                        className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3.5 py-2 text-sm font-mono"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">
                        Delayed Payment Interest Rate (% p.a.)
                      </label>
                      <input
                        type="number"
                        step="0.0001"
                        value={settingsData.interestRatePa}
                        onChange={(e) => setSettingsData({ ...settingsData, interestRatePa: e.target.value })}
                        className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3.5 py-2 text-sm font-mono"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">
                        Interest Grace Days
                      </label>
                      <input
                        type="number"
                        value={settingsData.interestGraceDays}
                        onChange={(e) => setSettingsData({ ...settingsData, interestGraceDays: Number(e.target.value) })}
                        className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3.5 py-2 text-sm font-mono"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">
                        GST on Under-Construction (%)
                      </label>
                      <input
                        type="number"
                        step="0.0001"
                        value={settingsData.gstRateUnderConstruction}
                        onChange={(e) => setSettingsData({ ...settingsData, gstRateUnderConstruction: e.target.value })}
                        className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3.5 py-2 text-sm font-mono"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">
                        Lead Unit Hold Duration (Hours)
                      </label>
                      <input
                        type="number"
                        value={settingsData.holdHoursDefault}
                        onChange={(e) => setSettingsData({ ...settingsData, holdHoursDefault: Number(e.target.value) })}
                        className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3.5 py-2 text-sm font-mono"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">
                        Channel Partner Tag Validity (Days)
                      </label>
                      <input
                        type="number"
                        value={settingsData.cpTagValidityDays}
                        onChange={(e) => setSettingsData({ ...settingsData, cpTagValidityDays: Number(e.target.value) })}
                        className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3.5 py-2 text-sm font-mono"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">
                        Brochure PDF / Cloud Download URL
                      </label>
                      <input
                        type="url"
                        placeholder="https://example.com/project-brochure.pdf"
                        value={settingsData.brochureUrl}
                        onChange={(e) => setSettingsData({ ...settingsData, brochureUrl: e.target.value })}
                        className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3.5 py-2 text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">
                      Bank Details for Demands &amp; Letters
                    </label>
                    <textarea
                      rows={2}
                      value={settingsData.bankDetailsText}
                      onChange={(e) => setSettingsData({ ...settingsData, bankDetailsText: e.target.value })}
                      placeholder="e.g. Kings Real Estate LLP - HDFC Bank A/C: 50200084729104, IFSC: HDFC0000128"
                      className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3.5 py-2 text-sm"
                    />
                  </div>

                  <div className="flex items-center justify-between pt-4 border-t dark:border-dark-700">
                    <span className="text-xs text-slate-500">
                      Changes will immediately reflect on new cost sheets and booking calculations.
                    </span>
                    <Button color="primary" type="submit" disabled={savingSettings}>
                      {savingSettings ? "Saving Settings..." : "Save Project Settings"}
                    </Button>
                  </div>
                </form>
              </Card>
            )}

            {/* TAB: BANNER & MEDIA ASSETS */}
            {activeTab === "media" && (
              <div className="space-y-6">
                <Card className="p-6 space-y-6">
                  <div className="border-b pb-4 dark:border-dark-700 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-dark-100 flex items-center gap-2">
                        <PhotoIcon className="size-5 text-primary-600" />
                        Project Cover Banner &amp; Visual Presentation
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-dark-400">
                        Select an attractive banner image and high-resolution architectural gallery for {currentSite?.name}.
                      </p>
                    </div>
                    <Button color="primary" size="sm" onClick={() => handleSaveSettings()} disabled={savingSettings}>
                      {savingSettings ? "Saving..." : "Save Media Assets"}
                    </Button>
                  </div>

                  {/* Project Logo (Used on All Project Documents) */}
                  <div className="p-4 rounded-2xl border border-slate-200 dark:border-dark-700 bg-slate-50/60 dark:bg-dark-850/40 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                      <div>
                        <label className="text-xs font-bold text-slate-800 dark:text-dark-200 block">
                          Project Logo (Document Letterhead &amp; Prints)
                        </label>
                        <p className="text-[11px] text-slate-500 dark:text-dark-400">
                          Each project has its own logo. Only this logo is used on all documents, letters, cost sheets, receipts, and demands for {currentSite?.name}.
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      {settingsData.logoUrl ? (
                        <div className="h-14 w-36 rounded-xl border border-slate-200 dark:border-dark-700 bg-white p-1.5 flex items-center justify-center shrink-0">
                          <img
                            src={settingsData.logoUrl}
                            alt={`${currentSite?.name || "Project"} Logo`}
                            className="max-h-full max-w-full object-contain"
                          />
                        </div>
                      ) : (
                        <div className="h-14 w-36 rounded-xl border border-dashed border-slate-300 dark:border-dark-600 bg-white/50 dark:bg-dark-800/50 flex items-center justify-center text-[11px] text-slate-400 shrink-0">
                          No Project Logo
                        </div>
                      )}
                      <div className="flex-1 min-w-[220px] flex flex-wrap gap-2">
                        <input
                          type="url"
                          placeholder={
                            settingsData.logoUrl.startsWith("data:")
                              ? "Uploaded local logo (click Clear to use a URL instead)"
                              : "Paste project logo URL (e.g. https://...)"
                          }
                          value={settingsData.logoUrl.startsWith("data:") ? "" : settingsData.logoUrl}
                          onChange={(e) => setSettingsData({ ...settingsData, logoUrl: e.target.value })}
                          className="flex-1 min-w-[200px] rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3.5 py-2 text-sm"
                        />
                        <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-primary-300 dark:border-primary-700 bg-primary-50 dark:bg-primary-950/40 text-primary-700 dark:text-primary-300 text-xs font-bold cursor-pointer hover:bg-primary-100 dark:hover:bg-primary-900/50 transition select-none">
                          <ArrowUpTrayIcon className="size-4" />
                          <span>Upload Logo</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={handleUploadLogo}
                          />
                        </label>
                        {settingsData.logoUrl && (
                          <Button
                            variant="outlined"
                            size="sm"
                            onClick={() => setSettingsData({ ...settingsData, logoUrl: "" })}
                          >
                            Clear
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Banner Input & Presets */}
                  <div className="space-y-4">
                    <div>
                      <label className="text-xs font-bold text-slate-700 dark:text-dark-300 block mb-1">
                        Hero Banner Image (URL or Upload)
                      </label>
                      <div className="flex flex-wrap gap-2">
                        <input
                          type="url"
                          placeholder={
                            settingsData.bannerUrl.startsWith("data:")
                              ? "Uploaded local image (click Clear to use a URL instead)"
                              : "Paste image URL (e.g. https://images.unsplash.com/...)"
                          }
                          value={settingsData.bannerUrl.startsWith("data:") ? "" : settingsData.bannerUrl}
                          onChange={(e) => setSettingsData({ ...settingsData, bannerUrl: e.target.value })}
                          className="flex-1 min-w-[220px] rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3.5 py-2 text-sm"
                        />
                        <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-primary-300 dark:border-primary-700 bg-primary-50 dark:bg-primary-950/40 text-primary-700 dark:text-primary-300 text-xs font-bold cursor-pointer hover:bg-primary-100 dark:hover:bg-primary-900/50 transition select-none">
                          <ArrowUpTrayIcon className="size-4" />
                          <span>Upload Image</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={handleUploadBanner}
                          />
                        </label>
                        {settingsData.bannerUrl && (
                          <Button
                            variant="outlined"
                            size="sm"
                            onClick={() => setSettingsData({ ...settingsData, bannerUrl: "" })}
                          >
                            Clear
                          </Button>
                        )}
                      </div>
                    </div>

                    {/* Quick Presets */}
                    <div>
                      <label className="text-xs font-semibold text-slate-600 dark:text-dark-400 block mb-2 flex items-center gap-1.5">
                        <SparklesIcon className="size-4 text-amber-500" />
                        Or pick from curated architectural presets:
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {PRESET_BANNERS.map((preset, idx) => (
                          <div
                            key={idx}
                            onClick={() => setSettingsData({ ...settingsData, bannerUrl: preset.url })}
                            className={`group relative h-24 rounded-2xl overflow-hidden cursor-pointer border-2 transition ${
                              settingsData.bannerUrl === preset.url
                                ? "border-primary-600 ring-2 ring-primary-500/30"
                                : "border-slate-200 dark:border-dark-700 hover:border-primary-400"
                            }`}
                          >
                            <img src={preset.url} alt={preset.name} className="w-full h-full object-cover group-hover:scale-105 transition" />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent p-2 flex items-end">
                              <span className="text-[11px] font-bold text-white leading-tight drop-shadow-xs">
                                {preset.name}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Live Banner Preview */}
                    {settingsData.bannerUrl && (
                      <div className="space-y-1.5 pt-2">
                        <span className="text-xs font-bold text-slate-600 dark:text-dark-300">Live Banner Preview:</span>
                        <div className="relative h-44 rounded-2xl overflow-hidden border border-slate-200 dark:border-dark-700">
                          <img src={settingsData.bannerUrl} alt="Preview" className="w-full h-full object-cover" />
                          <div className="absolute inset-0 bg-gradient-to-r from-slate-950/80 to-transparent p-4 flex flex-col justify-end">
                            <span className="text-xs uppercase font-mono font-bold text-primary-400">{currentSite?.code}</span>
                            <span className="text-xl font-black text-white">{currentSite?.name}</span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Project Gallery Images */}
                  <div className="border-t pt-6 dark:border-dark-700 space-y-4">
                    <div>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-dark-100">
                        Project Elevation &amp; Gallery Photos ({projectImages.length})
                      </h4>
                      <p className="text-xs text-slate-500">
                        Add sample flat renders, floor layout plans, clubhouse elevations, and site photos.
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <input
                        type="url"
                        placeholder="Add gallery image URL..."
                        value={newImageUrl}
                        onChange={(e) => setNewImageUrl(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddProjectImage();
                          }
                        }}
                        className="flex-1 min-w-[220px] rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3.5 py-2 text-sm"
                      />
                      <Button color="primary" onClick={handleAddProjectImage}>
                        <PlusIcon className="size-4 mr-1" /> Add URL
                      </Button>
                      <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-primary-300 dark:border-primary-700 bg-primary-50 dark:bg-primary-950/40 text-primary-700 dark:text-primary-300 text-xs font-bold cursor-pointer hover:bg-primary-100 dark:hover:bg-primary-900/50 transition select-none">
                        <ArrowUpTrayIcon className="size-4" />
                        <span>Upload Images</span>
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          className="hidden"
                          onChange={handleUploadGalleryImages}
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
                      {projectImages.map((imgUrl, i) => (
                        <div key={i} className="group relative h-28 rounded-2xl overflow-hidden border border-slate-200 dark:border-dark-700 bg-slate-100 dark:bg-dark-800">
                          <img src={imgUrl} alt={`Photo ${i + 1}`} className="w-full h-full object-cover" />
                          <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-2">
                            <button
                              onClick={() => handleRemoveProjectImage(i)}
                              className="p-1.5 rounded-full bg-rose-600 text-white hover:bg-rose-700 transition"
                              title="Remove photo"
                            >
                              <TrashIcon className="size-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                      {projectImages.length === 0 && (
                        <div className="col-span-full py-8 text-center text-xs text-slate-400 border-2 border-dashed rounded-2xl dark:border-dark-700">
                          No gallery photos added yet. Enter an image URL above to showcase project elevations.
                        </div>
                      )}
                    </div>
                  </div>
                </Card>
              </div>
            )}

            {/* TAB 2: STRUCTURE (WINGS & FLOORS) */}
            {activeTab === "structure" && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-dark-100">
                      Phases, Wings &amp; Floor Breakdown ({wings.length} Wings)
                    </h3>
                    <p className="text-xs text-slate-500">
                      Manage the architectural towers and vertical elevations for {currentSite?.name}.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="outlined" onClick={() => setBulkStructureModalOpen(true)}>
                      <Squares2X2Icon className="size-4 mr-1.5" /> Bulk Structure Generator
                    </Button>
                    <Button color="primary" onClick={openAddWingModal}>
                      <PlusIcon className="size-4 mr-1.5" /> Add Wing
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {wings.map((w) => {
                    const wingFloors = floors.filter((f) => f.wingId === w.id);
                    const wingUnits = units.filter((u) => u.wingId === w.id);
                    const availUnits = wingUnits.filter((u) => u.status === "available").length;
                    const phaseName = phases.find((p) => p.id === w.phaseId)?.name || "Phase Building";

                    return (
                      <Card key={w.id} className="p-5 space-y-4 hover:shadow-md transition">
                        <div className="flex items-start justify-between">
                          <div>
                            <Badge color="primary" className="mb-1 text-[11px]">
                              {phaseName}
                            </Badge>
                            <h4 className="text-base font-bold text-slate-900 dark:text-dark-100">{w.name}</h4>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => openEditWingModal(w)}
                              className="p-1 rounded-lg text-slate-500 hover:text-primary-600 hover:bg-slate-100 dark:hover:bg-dark-700"
                              title="Edit Wing"
                            >
                              <PencilSquareIcon className="size-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteWing(w)}
                              className="p-1 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                              title="Delete Wing"
                            >
                              <TrashIcon className="size-4" />
                            </button>
                            <span className="font-mono text-xs px-2 py-0.5 bg-slate-100 dark:bg-dark-700 rounded-lg font-bold">
                              {w.totalFloors} Flrs
                            </span>
                          </div>
                        </div>

                        <div className="border-t pt-3 dark:border-dark-700 text-xs text-slate-500 space-y-1.5">
                          <div className="flex justify-between">
                            <span>Configured Floors:</span>
                            <span className="font-bold text-slate-900 dark:text-dark-100">{wingFloors.length} levels</span>
                          </div>
                          <div className="flex justify-between">
                            <span>Total Units Linked:</span>
                            <span className="font-bold text-slate-900 dark:text-dark-100">{wingUnits.length} units</span>
                          </div>
                          <div className="flex justify-between">
                            <span>Available for Sale:</span>
                            <span className="font-semibold text-emerald-600">{availUnits} units</span>
                          </div>
                        </div>

                        <div className="pt-2 border-t dark:border-dark-700 flex justify-between items-center text-xs">
                          <button
                            onClick={() => {
                              setUnitWingFilter(String(w.id));
                              setActiveTab("units");
                            }}
                            className="text-primary-600 font-bold hover:underline flex items-center gap-1"
                          >
                            View Inventory &rarr;
                          </button>
                          <span className="text-[11px] text-slate-400">Wing ID: {w.id}</span>
                        </div>
                      </Card>
                    );
                  })}

                  {wings.length === 0 && (
                    <div className="col-span-full p-12 text-center border-2 border-dashed rounded-3xl dark:border-dark-700">
                      <Squares2X2Icon className="size-12 mx-auto text-slate-400 mb-3" />
                      <h4 className="text-base font-bold text-slate-800 dark:text-dark-100">No Wings Configured Yet</h4>
                      <p className="text-xs text-slate-500 mt-1 mb-4">
                        Click &quot;Bulk Structure Generator&quot; or &quot;Add Wing&quot; to configure towers for this site.
                      </p>
                      <Button color="primary" onClick={() => setBulkStructureModalOpen(true)}>
                        <PlusIcon className="size-4 mr-1.5" /> Generate Structure Now
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: UNIT TYPOLOGIES MASTER */}
            {activeTab === "unitTypes" && (
              <Card className="p-6 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b pb-4 dark:border-dark-700">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-dark-100 flex items-center gap-2">
                      <TagIcon className="size-5 text-primary-600" />
                      Unit Configurations Master ({unitTypes.length})
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-dark-400 mt-0.5">
                      Standard apartment types, commercial units, typologies, and baseline carpet areas.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="relative">
                      <MagnifyingGlassIcon className="size-4 absolute left-3 top-2.5 text-slate-400" />
                      <input
                        type="text"
                        placeholder="Search typologies..."
                        value={unitTypeSearch}
                        onChange={(e) => setUnitTypeSearch(e.target.value)}
                        className="pl-9 pr-3 py-1.5 text-xs rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800"
                      />
                    </div>
                    <Button color="primary" onClick={openAddUnitTypeModal}>
                      <PlusIcon className="size-4 mr-1.5" /> Add Configuration
                    </Button>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-dark-750 text-slate-600 dark:text-dark-300 font-bold border-b dark:border-dark-700 uppercase">
                      <tr>
                        <th className="py-3 px-4">Configuration Code</th>
                        <th className="py-3 px-4">Typology / Display Name</th>
                        <th className="py-3 px-4">Category</th>
                        <th className="py-3 px-4">Default Carpet Area</th>
                        <th className="py-3 px-4">Linked Units</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-dark-700">
                      {filteredUnitTypes.map((ut) => {
                        const linkedCount = units.filter((u) => u.unitTypeId === ut.id).length;
                        return (
                          <tr key={ut.id} className="hover:bg-slate-50/50 dark:hover:bg-dark-750/50">
                            <td className="py-3 px-4 font-mono font-bold text-slate-900 dark:text-dark-100">
                              {ut.code}
                            </td>
                            <td className="py-3 px-4 font-semibold text-slate-800 dark:text-dark-200">
                              {ut.name}
                            </td>
                            <td className="py-3 px-4">
                              <Badge color={ut.category === "RES" ? "primary" : "warning"}>
                                {ut.category === "RES" ? "Residential" : "Commercial"}
                              </Badge>
                            </td>
                            <td className="py-3 px-4 font-mono">
                              {ut.defaultCarpetArea ? `${ut.defaultCarpetArea} sq ft` : "—"}
                            </td>
                            <td className="py-3 px-4 font-bold text-slate-600 dark:text-dark-300">
                              {linkedCount} units
                            </td>
                            <td className="py-3 px-4 text-right space-x-2">
                              <button
                                onClick={() => openEditUnitTypeModal(ut)}
                                className="p-1 rounded-md text-slate-500 hover:text-primary-600"
                                title="Edit"
                              >
                                <PencilSquareIcon className="size-4 inline" />
                              </button>
                              <button
                                onClick={() => handleDeleteUnitType(ut)}
                                className="p-1 rounded-md text-slate-500 hover:text-rose-600"
                                title="Delete"
                              >
                                <TrashIcon className="size-4 inline" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                      {filteredUnitTypes.length === 0 && (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-slate-400">
                            No unit configurations found matching your search.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}

            {/* TAB 4: UNITS INVENTORY */}
            {activeTab === "units" && (
              <Card className="p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b pb-4 dark:border-dark-700">
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-dark-100">
                      Units Inventory ({units.length} Total Units)
                    </h3>
                    <p className="text-xs text-slate-500">
                      Filter, configure rates, areas, orientation, and generate inventory for {currentSite?.name}.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button variant="outlined" size="sm" onClick={exportUnitsToCSV}>
                      <ArrowDownTrayIcon className="size-3.5 mr-1" /> Export CSV
                    </Button>
                    <Button variant="outlined" size="sm" onClick={() => setBulkUnitsModalOpen(true)}>
                      <Squares2X2Icon className="size-3.5 mr-1" /> Bulk Generate Units
                    </Button>
                    <Button color="primary" size="sm" onClick={openAddUnitModal}>
                      <PlusIcon className="size-3.5 mr-1" /> Add Single Unit
                    </Button>
                  </div>
                </div>

                {/* Filters Row */}
                <div className="flex flex-wrap items-center gap-3 bg-slate-50 dark:bg-dark-750 p-3 rounded-2xl border dark:border-dark-700 text-xs">
                  <div className="flex items-center gap-1.5 flex-1 min-w-[200px]">
                    <MagnifyingGlassIcon className="size-4 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search unit number..."
                      value={unitSearch}
                      onChange={(e) => {
                        setUnitSearch(e.target.value);
                        setUnitPage(1);
                      }}
                      className="w-full bg-transparent border-0 focus:ring-0 p-0 text-xs"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="text-slate-500 font-semibold">Wing:</label>
                    <Select
                      value={unitWingFilter}
                      onChange={(e) => {
                        setUnitWingFilter(e.target.value);
                        setUnitPage(1);
                      }}
                      className="rounded-lg border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-2 py-1 text-xs"
                    >
                      <option value="all">All Wings ({wings.length})</option>
                      {wings.map((w) => (
                        <option key={w.id} value={String(w.id)}>
                          {w.name}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="text-slate-500 font-semibold">Status:</label>
                    <Select
                      value={unitStatusFilter}
                      onChange={(e) => {
                        setUnitStatusFilter(e.target.value);
                        setUnitPage(1);
                      }}
                      className="rounded-lg border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-2 py-1 text-xs"
                    >
                      <option value="all">All Statuses</option>
                      <option value="available">Available ({units.filter((u) => u.status === "available").length})</option>
                      <option value="hold">On Hold ({units.filter((u) => u.status === "hold").length})</option>
                      <option value="booked">Booked ({units.filter((u) => u.status === "booked").length})</option>
                      <option value="blocked">Blocked ({units.filter((u) => u.status === "blocked").length})</option>
                    </Select>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-dark-750 text-slate-600 dark:text-dark-300 font-bold border-b dark:border-dark-700 uppercase">
                      <tr>
                        <th className="py-2.5 px-3">Unit No</th>
                        <th className="py-2.5 px-3">Wing &amp; Floor</th>
                        <th className="py-2.5 px-3">Typology</th>
                        <th className="py-2.5 px-3">Carpet / Saleable</th>
                        <th className="py-2.5 px-3">Base Rate</th>
                        <th className="py-2.5 px-3">Floor Rise</th>
                        <th className="py-2.5 px-3">PLC</th>
                        <th className="py-2.5 px-3">Facing</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-dark-700">
                      {paginatedUnits.map((u) => {
                        const wingName = wings.find((w) => w.id === u.wingId)?.name || "—";
                        const floorName = floors.find((f) => f.id === u.floorId)?.name || "—";
                        const typeCode = unitTypes.find((ut) => ut.id === u.unitTypeId)?.code || "—";

                        return (
                          <tr key={u.id} className="hover:bg-slate-50/50 dark:hover:bg-dark-750/50">
                            <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-dark-100">
                              {u.unitNo}
                            </td>
                            <td className="py-2.5 px-3">
                              <span className="font-semibold text-slate-800 dark:text-dark-200">{wingName}</span>
                              <span className="text-slate-400 block text-[11px]">{floorName}</span>
                            </td>
                            <td className="py-2.5 px-3">
                              <span className="font-mono font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-dark-700">
                                {typeCode}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 font-mono">
                              <div>{u.carpetArea || "—"} sq ft</div>
                              <div className="text-[10px] text-slate-400">Sal: {u.saleableArea || "—"}</div>
                            </td>
                            <td className="py-2.5 px-3 font-mono">₹{Number(u.baseRate || 0).toLocaleString()}</td>
                            <td className="py-2.5 px-3 font-mono">₹{Number(u.floorRiseRate || 0).toLocaleString()}</td>
                            <td className="py-2.5 px-3 font-mono">₹{Number(u.plcAmount || 0).toLocaleString()}</td>
                            <td className="py-2.5 px-3">{u.facing || "—"}</td>
                            <td className="py-2.5 px-3">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                  u.status === "available"
                                    ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300"
                                    : u.status === "hold"
                                    ? "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300"
                                    : u.status === "booked"
                                    ? "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300"
                                    : "bg-slate-100 text-slate-700 dark:bg-dark-700 dark:text-dark-300"
                                }`}
                              >
                                {u.status}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-right space-x-1.5">
                              <button
                                onClick={() => openEditUnitModal(u)}
                                className="p-1 rounded text-slate-500 hover:text-primary-600"
                                title="Edit Unit"
                              >
                                <PencilSquareIcon className="size-4 inline" />
                              </button>
                              <button
                                onClick={() => handleDeleteUnit(u)}
                                className="p-1 rounded text-slate-500 hover:text-rose-600"
                                title="Delete Unit"
                              >
                                <TrashIcon className="size-4 inline" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                      {paginatedUnits.length === 0 && (
                        <tr>
                          <td colSpan={10} className="py-8 text-center text-slate-400">
                            No units found matching criteria.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Pagination Controls */}
                <div className="flex items-center justify-between pt-3 border-t dark:border-dark-700 text-xs">
                  <span className="text-slate-500">
                    Showing {(unitPage - 1) * unitsPerPage + 1} to{" "}
                    {Math.min(unitPage * unitsPerPage, filteredUnits.length)} of {filteredUnits.length} units
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="outlined"
                      size="sm"
                      disabled={unitPage <= 1}
                      onClick={() => setUnitPage((p) => Math.max(1, p - 1))}
                    >
                      Previous
                    </Button>
                    <span className="px-2 font-bold text-slate-700 dark:text-dark-300">
                      Page {unitPage} of {totalUnitPages}
                    </span>
                    <Button
                      variant="outlined"
                      size="sm"
                      disabled={unitPage >= totalUnitPages}
                      onClick={() => setUnitPage((p) => Math.min(totalUnitPages, p + 1))}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              </Card>
            )}

            {/* TAB 5: PARKING SLOTS */}
            {activeTab === "parking" && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-dark-100">
                      Parking Bays ({parkingSlots.length})
                    </h3>
                    <p className="text-xs text-slate-500">
                      Configured stilt, open, podium, basement, and tower parking bays for {currentSite?.name}.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button variant="outlined" size="sm" onClick={exportParkingToCSV}>
                      <ArrowDownTrayIcon className="size-3.5 mr-1" /> Export CSV
                    </Button>
                    {parkingSlots.length > 0 && (
                      <>
                        <Button
                          variant="outlined"
                          size="sm"
                          onClick={handleDeleteAllParking}
                          disabled={deletingAllParking}
                          className="border-rose-300 text-rose-600 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-400 dark:hover:bg-rose-950/30"
                        >
                          <TrashIcon className="size-3.5 mr-1" />
                          {deletingAllParking ? "Deleting..." : "Delete All"}
                        </Button>
                        <Button
                          variant="outlined"
                          size="sm"
                          onClick={() => openBatchParkingModal(true)}
                          className="border-amber-300 text-amber-700 hover:bg-amber-50 dark:border-amber-800 dark:text-amber-300 dark:hover:bg-amber-950/30"
                        >
                          <ArrowPathIcon className="size-3.5 mr-1" /> Delete &amp; Regenerate
                        </Button>
                      </>
                    )}
                    <Button variant="outlined" size="sm" onClick={() => openBatchParkingModal(false)}>
                      <PlusIcon className="size-3.5 mr-1" /> Batch Generate Bays
                    </Button>
                    <Button color="primary" size="sm" onClick={openAddParkingModal}>
                      <PlusIcon className="size-3.5 mr-1" /> Add Single Bay
                    </Button>
                  </div>
                </div>

                {/* Parking Filters */}
                <div className="flex flex-wrap items-center gap-3 bg-white dark:bg-dark-800 p-3 rounded-2xl border dark:border-dark-700 text-xs">
                  <div className="flex items-center gap-1.5 flex-1 min-w-[180px]">
                    <MagnifyingGlassIcon className="size-4 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search slot number..."
                      value={parkingSearch}
                      onChange={(e) => setParkingSearch(e.target.value)}
                      className="w-full bg-transparent border-0 focus:ring-0 p-0 text-xs"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="text-slate-500 font-semibold">Type:</label>
                    <Select
                      value={parkingTypeFilter}
                      onChange={(e) => setParkingTypeFilter(e.target.value)}
                      className="rounded-lg border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-2 py-1 text-xs"
                    >
                      <option value="all">All Types</option>
                      <option value="stilt">Stilt</option>
                      <option value="open">Open</option>
                      <option value="podium">Podium</option>
                      <option value="basement">Basement</option>
                      <option value="tower">Tower</option>
                    </Select>
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="text-slate-500 font-semibold">Status:</label>
                    <Select
                      value={parkingStatusFilter}
                      onChange={(e) => setParkingStatusFilter(e.target.value)}
                      className="rounded-lg border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-2 py-1 text-xs"
                    >
                      <option value="all">All Statuses</option>
                      <option value="available">Available</option>
                      <option value="hold">On Hold</option>
                      <option value="booked">Booked</option>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
                  {filteredParking.map((pk) => (
                    <Card key={pk.id} className="p-3 text-center space-y-1 border hover:shadow-md transition relative group">
                      <div className="absolute top-1.5 right-1.5 hidden group-hover:flex items-center gap-1">
                        <button
                          onClick={() => openEditParkingModal(pk)}
                          className="p-0.5 text-slate-400 hover:text-primary-600"
                          title="Edit"
                        >
                          <PencilSquareIcon className="size-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteParkingSlot(pk)}
                          className="p-0.5 text-slate-400 hover:text-rose-600"
                          title="Delete"
                        >
                          <TrashIcon className="size-3.5" />
                        </button>
                      </div>

                      <span className="font-mono text-sm font-bold block text-slate-900 dark:text-dark-100">
                        {pk.slotNo}
                      </span>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">{pk.type}</span>
                      <span className="font-mono text-xs font-semibold text-slate-600 dark:text-dark-300 block">
                        ₹{(Number(pk.price) / 100000).toFixed(1)} Lakh
                      </span>
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[9px] font-bold uppercase ${
                          pk.status === "available"
                            ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                            : "bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300"
                        }`}
                      >
                        {pk.status}
                      </span>
                    </Card>
                  ))}
                  {filteredParking.length === 0 && (
                    <div className="col-span-full py-12 text-center text-slate-400">
                      No parking bays found matching filters.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 7: PRICE LIST & CHANGE HISTORY */}
            {activeTab === "pricing" && (
              <div className="space-y-6">
                {/* Summary Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <Card className="p-4 space-y-1 border">
                    <span className="text-xs font-semibold text-slate-500">Base Carpet Rate</span>
                    <div className="text-xl font-bold font-mono text-slate-900 dark:text-dark-100">
                      ₹{Number(activePriceList?.baseRate ?? priceListForm.baseRate).toLocaleString("en-IN")}{" "}
                      <span className="text-xs font-normal text-slate-400">/ sq ft</span>
                    </div>
                    <p className="text-[11px] text-slate-400">
                      {activePriceList ? `Active Revision v${activePriceList.version}` : "Default baseline (not saved yet)"}
                    </p>
                  </Card>

                  <Card className="p-4 space-y-1 border">
                    <span className="text-xs font-semibold text-slate-500">Floor Rise Escalation</span>
                    <div className="text-xl font-bold font-mono text-primary-600">
                      +₹{Number(activePriceList?.floorRiseRate ?? priceListForm.floorRiseRate).toLocaleString("en-IN")}{" "}
                      <span className="text-xs font-normal text-slate-400">/ sq ft / floor</span>
                    </div>
                    <p className="text-[11px] text-slate-400">
                      Applies above floor {activePriceList?.floorRiseFromFloor ?? priceListForm.floorRiseFromFloor}
                    </p>
                  </Card>

                  <Card className="p-4 space-y-1 border">
                    <span className="text-xs font-semibold text-slate-500">Car Parking Charges</span>
                    <div className="text-xl font-bold font-mono text-slate-900 dark:text-dark-100">
                      ₹{Number(activePriceList?.parkingPrice ?? priceListForm.parkingPrice).toLocaleString("en-IN")}{" "}
                      <span className="text-xs font-normal text-slate-400">
                        {activePriceList?.parkingType ?? priceListForm.parkingType}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400">
                      {Number(activePriceList?.parkingGstPct ?? priceListForm.parkingGstPct)}% GST applicable
                    </p>
                  </Card>

                  <Card className="p-4 space-y-1 border">
                    <span className="text-xs font-semibold text-slate-500">Last Updated By</span>
                    <div className="text-sm font-bold text-slate-900 dark:text-dark-100 truncate">
                      {activePriceList?.createdByName || "—"}
                    </div>
                    <p className="text-[11px] text-slate-400">
                      {activePriceList?.createdAt
                        ? new Date(activePriceList.createdAt).toLocaleString("en-IN")
                        : "No revisions recorded yet"}
                    </p>
                  </Card>
                </div>

                {/* Add / Update Price List Form */}
                <Card className="p-6">
                  <form onSubmit={handleSavePriceList} className="space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b pb-4 dark:border-dark-700">
                      <div>
                        <h3 className="text-base font-bold text-slate-900 dark:text-dark-100 flex items-center gap-2">
                          <CurrencyRupeeIcon className="size-5 text-primary-600" />
                          {activePriceList ? `Update Project Price List (Next: v${activePriceList.version + 1})` : "Configure Initial Project Price List"}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-dark-400">
                          Every save creates a new versioned snapshot and logs who changed what in the audit history below.
                        </p>
                      </div>
                      {priceListNotice && (
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 dark:bg-emerald-950/50 dark:text-emerald-300 px-3 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800">
                          <CheckCircleIcon className="size-4 shrink-0" />
                          {priceListNotice}
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">
                          Base Carpet Rate (₹ / sq ft) *
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          required
                          className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3 py-2 text-sm font-mono"
                          value={priceListForm.baseRate}
                          onChange={(e) => setPriceListForm({ ...priceListForm, baseRate: Number(e.target.value) })}
                        />
                      </div>

                      <div>
                        <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">
                          Floor Rise Escalation (₹ / sq ft / floor) *
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          required
                          className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3 py-2 text-sm font-mono"
                          value={priceListForm.floorRiseRate}
                          onChange={(e) => setPriceListForm({ ...priceListForm, floorRiseRate: Number(e.target.value) })}
                        />
                      </div>

                      <div>
                        <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">
                          Floor Rise Applies Above Floor
                        </label>
                        <input
                          type="number"
                          min="0"
                          className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3 py-2 text-sm font-mono"
                          value={priceListForm.floorRiseFromFloor}
                          onChange={(e) => setPriceListForm({ ...priceListForm, floorRiseFromFloor: Number(e.target.value) })}
                        />
                      </div>

                      <div>
                        <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">
                          Car Parking Charges (₹) *
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          required
                          className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3 py-2 text-sm font-mono"
                          value={priceListForm.parkingPrice}
                          onChange={(e) => setPriceListForm({ ...priceListForm, parkingPrice: Number(e.target.value) })}
                        />
                      </div>

                      <div>
                        <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">
                          Default Parking Type
                        </label>
                        <Select
                          className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3 py-2 text-sm"
                          value={priceListForm.parkingType}
                          onChange={(e) => setPriceListForm({ ...priceListForm, parkingType: e.target.value as any })}
                        >
                          <option value="stilt">Stilt</option>
                          <option value="open">Open</option>
                          <option value="podium">Podium</option>
                          <option value="basement">Basement</option>
                          <option value="tower">Tower</option>
                        </Select>
                      </div>

                      <div>
                        <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">
                          Parking GST (%)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3 py-2 text-sm font-mono"
                          value={priceListForm.parkingGstPct}
                          onChange={(e) => setPriceListForm({ ...priceListForm, parkingGstPct: Number(e.target.value) })}
                        />
                      </div>

                      <div>
                        <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">
                          Effective From
                        </label>
                        <input
                          type="date"
                          className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3 py-2 text-sm"
                          value={priceListForm.effectiveFrom}
                          onChange={(e) => setPriceListForm({ ...priceListForm, effectiveFrom: e.target.value })}
                        />
                      </div>

                      <div className="md:col-span-2">
                        <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">
                          Reason / Remarks for Change
                        </label>
                        <input
                          type="text"
                          placeholder="e.g., Q2 base rate revision after plinth completion"
                          className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3 py-2 text-sm"
                          value={priceListForm.reason}
                          onChange={(e) => setPriceListForm({ ...priceListForm, reason: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t dark:border-dark-700">
                      <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-dark-300 cursor-pointer">
                        <input
                          type="checkbox"
                          className="rounded border-slate-300"
                          checked={priceListForm.applyToAvailableUnits}
                          onChange={(e) =>
                            setPriceListForm({ ...priceListForm, applyToAvailableUnits: e.target.checked })
                          }
                        />
                        Also apply new Base Rate &amp; Floor Rise to all{" "}
                        <span className="font-bold text-emerald-600">
                          {units.filter((u) => u.status === "available").length} available
                        </span>{" "}
                        units (booked/sold units stay unchanged)
                      </label>

                      <div className="flex items-center gap-2">
                        <Link
                          to="/realty/setup/charges"
                          className="text-xs font-semibold text-primary-600 hover:underline px-3 py-2"
                        >
                          Manage Charge Heads →
                        </Link>
                        <Button color="primary" type="submit" disabled={savingPriceList}>
                          {savingPriceList ? "Saving Revision..." : activePriceList ? "Save New Price Revision" : "Save Price List"}
                        </Button>
                      </div>
                    </div>
                  </form>
                </Card>

                {/* Change History (Where / Who / What Changed / When) */}
                <Card className="p-6 space-y-4">
                  <div className="flex items-center justify-between border-b pb-3 dark:border-dark-700">
                    <div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-dark-100 flex items-center gap-2">
                        <ClockIcon className="size-5 text-primary-600" />
                        Price List &amp; Charge Change History
                      </h3>
                      <p className="text-xs text-slate-500">
                        Complete audit trail showing where, who, what changed, and when.
                      </p>
                    </div>
                    <Badge color="primary" className="text-xs">
                      {priceHistory.auditLogs.length} Audit Entries
                    </Badge>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 dark:bg-dark-750 text-slate-600 dark:text-dark-300 font-bold border-b dark:border-dark-700 uppercase">
                        <tr>
                          <th className="py-2.5 px-3">When</th>
                          <th className="py-2.5 px-3">Where</th>
                          <th className="py-2.5 px-3">Who</th>
                          <th className="py-2.5 px-3">Action</th>
                          <th className="py-2.5 px-3">What Changed</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-dark-700">
                        {priceHistory.auditLogs.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="py-8 text-center text-slate-400">
                              No price or charge changes recorded yet for this project.
                            </td>
                          </tr>
                        ) : (
                          priceHistory.auditLogs.map((log: any) => {
                            const diff = log.diffJson || {};
                            const changes: any[] = Array.isArray(diff.changes) ? diff.changes : [];
                            return (
                              <tr key={log.id} className="hover:bg-slate-50/70 dark:hover:bg-dark-750/60 align-top">
                                <td className="py-3 px-3 whitespace-nowrap font-mono text-[11px] text-slate-500">
                                  {new Date(log.createdAt).toLocaleString("en-IN")}
                                </td>
                                <td className="py-3 px-3 font-medium text-slate-800 dark:text-dark-100">
                                  {diff.where || log.entity}
                                  {diff.reason && (
                                    <div className="text-[11px] text-slate-400 font-normal mt-0.5">
                                      Reason: {diff.reason}
                                    </div>
                                  )}
                                  {diff.applyToAvailableUnits && (
                                    <div className="text-[11px] text-emerald-600 font-normal mt-0.5">
                                      Applied to {diff.updatedUnitsCount ?? 0} available units
                                    </div>
                                  )}
                                </td>
                                <td className="py-3 px-3">
                                  <div className="font-semibold text-slate-800 dark:text-dark-100">
                                    {log.userName || "System"}
                                  </div>
                                  {log.userEmail && (
                                    <div className="text-[11px] text-slate-400">{log.userEmail}</div>
                                  )}
                                </td>
                                <td className="py-3 px-3 whitespace-nowrap">
                                  <Badge color={log.action.includes("DELETE") ? "error" : log.action.includes("CREATE") ? "success" : "primary"} className="text-[10px]">
                                    {log.action.replace(/_/g, " ")}
                                  </Badge>
                                </td>
                                <td className="py-3 px-3">
                                  {changes.length === 0 ? (
                                    <span className="text-slate-400">Saved snapshot</span>
                                  ) : (
                                    <div className="space-y-1">
                                      {changes.map((c, i) => (
                                        <div key={i} className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                          <span className="font-semibold text-slate-700 dark:text-dark-200">{c.label}:</span>
                                          {c.from !== null && c.from !== undefined && (
                                            <span className="line-through text-rose-500 font-mono">
                                              {String(c.from)}
                                            </span>
                                          )}
                                          <span className="text-slate-400">→</span>
                                          <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                                            {String(c.to)}
                                          </span>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </div>
            )}
          </>
        )}

        {/* ── MODALS ──────────────────────────────────────────────────────── */}

        {/* PROJECT SWITCHER MODAL */}
        {projectSwitcherOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-2xs">
            <div className="bg-white dark:bg-dark-800 rounded-3xl border border-slate-200 dark:border-dark-700 w-full max-w-2xl shadow-2xl p-6 space-y-4 max-h-[90vh] flex flex-col">
              <div className="flex items-center justify-between border-b pb-3 dark:border-dark-700">
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-dark-100 flex items-center gap-2">
                    <BuildingOfficeIcon className="size-5 text-primary-600" />
                    Select Active Project
                  </h3>
                  <p className="text-xs text-slate-500">
                    Choose which project you want to manage. Your choice is remembered automatically on refresh.
                  </p>
                </div>
                <button onClick={() => setProjectSwitcherOpen(false)} className="text-slate-400 hover:text-slate-600">
                  <XMarkIcon className="size-5" />
                </button>
              </div>

              {/* Company Filter Tabs inside Project Switcher */}
              {companies.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
                  <button
                    type="button"
                    onClick={() => setSwitcherCompanyFilter("all")}
                    className={`px-3 py-1.5 rounded-lg font-bold transition shrink-0 ${
                      switcherCompanyFilter === "all"
                        ? "bg-primary-600 text-white shadow-xs"
                        : "bg-slate-100 dark:bg-dark-700 text-slate-600 dark:text-dark-300 hover:bg-slate-200"
                    }`}
                  >
                    All Companies ({sites.length})
                  </button>
                  {companies.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSwitcherCompanyFilter(c.id)}
                      className={`px-3 py-1.5 rounded-lg font-bold transition shrink-0 whitespace-nowrap ${
                        switcherCompanyFilter === c.id
                          ? "bg-primary-600 text-white shadow-xs"
                          : "bg-slate-100 dark:bg-dark-700 text-slate-600 dark:text-dark-300 hover:bg-slate-200"
                      }`}
                    >
                      {c.name} ({sites.filter((s) => s.companyId === c.id).length})
                    </button>
                  ))}
                </div>
              )}

              <div className="relative">
                <MagnifyingGlassIcon className="size-4 absolute left-3.5 top-3 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search project by name or code..."
                  value={projectSearchQuery}
                  onChange={(e) => setProjectSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 text-sm rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-750"
                  autoFocus
                />
              </div>

              <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
                {filteredSitesForModal.map((site) => {
                  const isCurrent = site.id === selectedSiteId;
                  return (
                    <div
                      key={site.id}
                      onClick={() => {
                        setSelectedSiteId(site.id);
                        localStorage.setItem(STORAGE_KEY, String(site.id));
                        if (site.companyId) {
                          localStorage.setItem("builderp_realty_selected_company_id", String(site.companyId));
                        }
                        setProjectSwitcherOpen(false);
                      }}
                      className={`p-4 rounded-2xl border cursor-pointer transition flex items-center justify-between gap-4 ${
                        isCurrent
                          ? "border-primary-600 bg-primary-50/50 dark:bg-primary-950/30 ring-2 ring-primary-500/20"
                          : "border-slate-200 dark:border-dark-700 hover:border-primary-400 hover:bg-slate-50/60 dark:hover:bg-dark-750"
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-dark-700 text-slate-800 dark:text-dark-200">
                            {site.code}
                          </span>
                          <h4 className="text-base font-bold text-slate-900 dark:text-dark-100">{site.name}</h4>
                          {site.companyName && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900/40">
                              {site.companyName}
                            </span>
                          )}
                          {isCurrent && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                              Currently Active
                            </span>
                          )}
                        </div>
                        {site.city && (
                          <div className="text-xs text-slate-500 flex items-center gap-1">
                            <MapPinIcon className="size-3.5" />
                            {site.city} {site.address ? `• ${site.address}` : ""}
                          </div>
                        )}
                      </div>

                      <Button
                        size="sm"
                        color={isCurrent ? "primary" : "neutral"}
                        variant={isCurrent ? "filled" : "outlined"}
                      >
                        {isCurrent ? "Active" : "Select"}
                      </Button>
                    </div>
                  );
                })}

                {filteredSitesForModal.length === 0 && (
                  <div className="py-12 text-center text-slate-400 text-sm">
                    No project sites found matching &quot;{projectSearchQuery}&quot;.
                  </div>
                )}
              </div>

              <div className="flex justify-end pt-3 border-t dark:border-dark-700">
                <Button variant="outlined" onClick={() => setProjectSwitcherOpen(false)}>
                  Close
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* ELEVATION GRID EXPLAINER MODAL */}
        {showElevationInfo && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-2xs">
            <div className="bg-white dark:bg-dark-800 rounded-3xl border border-slate-200 dark:border-dark-700 w-full max-w-lg shadow-2xl p-6 space-y-4">
              <div className="flex items-center justify-between border-b pb-3 dark:border-dark-700">
                <h3 className="text-base font-bold text-slate-900 dark:text-dark-100 flex items-center gap-2">
                  <Squares2X2Icon className="size-5 text-primary-600" />
                  What is the Elevation Grid?
                </h3>
                <button onClick={() => setShowElevationInfo(false)} className="text-slate-400 hover:text-slate-600">
                  <XMarkIcon className="size-5" />
                </button>
              </div>

              <div className="space-y-3 text-xs text-slate-600 dark:text-dark-300 leading-relaxed">
                <p>
                  In real estate development, an <strong>Elevation Grid</strong> (also known as a <em>Stacking Plan</em> or <em>Building Matrix</em>) is the interactive visual 2D cross-section of your architectural tower:
                </p>
                <div className="bg-slate-50 dark:bg-dark-750 p-3.5 rounded-2xl border dark:border-dark-700 space-y-2">
                  <div className="flex items-center gap-2 font-bold text-slate-800 dark:text-dark-100">
                    <span className="size-3 rounded-full bg-emerald-500 inline-block" />
                    Floor-by-Floor Visual Representation:
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Floors are stacked vertically from Top Penthouse down to Ground floor. Each floor displays its individual apartment units horizontally.
                  </p>
                  <div className="grid grid-cols-2 gap-2 pt-1 font-mono text-[10px]">
                    <span className="p-1 rounded bg-emerald-100 text-emerald-800 text-center">Available (Open to sell)</span>
                    <span className="p-1 rounded bg-amber-100 text-amber-800 text-center">Hold (Client reservation)</span>
                    <span className="p-1 rounded bg-blue-100 text-blue-800 text-center">Booked (Token paid)</span>
                    <span className="p-1 rounded bg-slate-200 text-slate-700 text-center">Blocked (Investor/Mgt quota)</span>
                  </div>
                </div>

                <p>
                  Clicking any unit block in the Elevation Grid allows sales managers to instantly inspect floor plans, view floor-rise pricing, put the unit on temporary hold, or print a quotation cost sheet for visiting prospects.
                </p>
              </div>

              <div className="flex items-center justify-between pt-3 border-t dark:border-dark-700">
                <Button variant="outlined" onClick={() => setShowElevationInfo(false)}>
                  Close
                </Button>
                <Link to="/realty/inventory">
                  <Button color="primary" className="flex items-center gap-1.5">
                    Open Elevation Grid Now &rarr;
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        )}

        {/* 1. Bulk Structure Generator Modal */}
        {bulkStructureModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-2xs">
            <div className="bg-white dark:bg-dark-800 rounded-3xl border border-slate-200 dark:border-dark-700 w-full max-w-md shadow-2xl p-6 space-y-4">
              <div className="flex items-center justify-between border-b pb-3 dark:border-dark-700">
                <h3 className="text-base font-bold text-slate-900 dark:text-dark-100">Bulk Structure Generator</h3>
                <button onClick={() => setBulkStructureModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                  <XMarkIcon className="size-5" />
                </button>
              </div>
              <p className="text-xs text-slate-500">
                Quickly create Phase, Wing, and auto-generate Ground + N floors for {currentSite?.name}.
              </p>

              <form onSubmit={handleCreateBulkStructure} className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">Phase Name</label>
                  <input
                    type="text"
                    required
                    value={structureForm.phaseName}
                    onChange={(e) => setStructureForm({ ...structureForm, phaseName: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3.5 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">Wing Name</label>
                  <input
                    type="text"
                    required
                    value={structureForm.wingName}
                    onChange={(e) => setStructureForm({ ...structureForm, wingName: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3.5 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">
                    Total Residential Floors
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={100}
                    value={structureForm.totalFloors}
                    onChange={(e) => setStructureForm({ ...structureForm, totalFloors: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3.5 py-2 text-sm font-mono"
                  />
                </div>

                <div className="flex items-center justify-end gap-3 pt-4 border-t dark:border-dark-700">
                  <Button variant="outlined" onClick={() => setBulkStructureModalOpen(false)}>
                    Cancel
                  </Button>
                  <Button color="primary" type="submit" disabled={generatingStructure}>
                    {generatingStructure ? "Generating..." : "Generate Structure"}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* 2. Add / Edit Wing Modal */}
        {wingModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-2xs">
            <div className="bg-white dark:bg-dark-800 rounded-3xl border border-slate-200 dark:border-dark-700 w-full max-w-md shadow-2xl p-6 space-y-4">
              <div className="flex items-center justify-between border-b pb-3 dark:border-dark-700">
                <h3 className="text-base font-bold text-slate-900 dark:text-dark-100">
                  {editingWing ? `Edit Wing (${editingWing.name})` : "Add Wing Tower"}
                </h3>
                <button onClick={() => setWingModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                  <XMarkIcon className="size-5" />
                </button>
              </div>

              <form onSubmit={handleSaveWing} className="space-y-4">
                {!editingWing && (
                  <div>
                    <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">
                      Project Phase *
                    </label>
                    <Select
                      value={wingForm.phaseId}
                      onChange={(e) => setWingForm({ ...wingForm, phaseId: Number(e.target.value) })}
                      className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3.5 py-2 text-sm"
                    >
                      {phases.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                      <option value={0}>+ Create New Phase...</option>
                    </Select>

                    {wingForm.phaseId === 0 && (
                      <input
                        type="text"
                        placeholder="Enter New Phase Name (e.g. Phase 2)"
                        required
                        value={wingForm.newPhaseName}
                        onChange={(e) => setWingForm({ ...wingForm, newPhaseName: e.target.value })}
                        className="mt-2 w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3.5 py-2 text-sm"
                      />
                    )}
                  </div>
                )}

                <div>
                  <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">
                    Wing / Tower Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Wing C or Tower 3"
                    value={wingForm.name}
                    onChange={(e) => setWingForm({ ...wingForm, name: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3.5 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">
                    Total Floors *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={100}
                    value={wingForm.totalFloors}
                    onChange={(e) => setWingForm({ ...wingForm, totalFloors: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3.5 py-2 text-sm font-mono"
                  />
                </div>

                {!editingWing && (
                  <div className="space-y-2 pt-1 text-xs text-slate-600 dark:text-dark-300">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={wingForm.groundFloor}
                        onChange={(e) => setWingForm({ ...wingForm, groundFloor: e.target.checked })}
                        className="rounded text-primary-600"
                      />
                      Include Ground Floor (Level 0)
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={wingForm.generateFloors}
                        onChange={(e) => setWingForm({ ...wingForm, generateFloors: e.target.checked })}
                        className="rounded text-primary-600"
                      />
                      Auto-generate floor records (Floor 1 to {wingForm.totalFloors})
                    </label>
                  </div>
                )}

                <div className="flex items-center justify-end gap-3 pt-4 border-t dark:border-dark-700">
                  <Button variant="outlined" onClick={() => setWingModalOpen(false)}>
                    Cancel
                  </Button>
                  <Button color="primary" type="submit" disabled={savingWing}>
                    {savingWing ? "Saving..." : editingWing ? "Update Wing" : "Create Wing"}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* 3. Unit Configuration Master Modal */}
        {unitTypeModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-2xs">
            <div className="bg-white dark:bg-dark-800 rounded-3xl border border-slate-200 dark:border-dark-700 w-full max-w-md shadow-2xl p-6 space-y-4">
              <div className="flex items-center justify-between border-b pb-3 dark:border-dark-700">
                <h3 className="text-base font-bold text-slate-900 dark:text-dark-100 flex items-center gap-2">
                  <TagIcon className="size-5 text-primary-600" />
                  {editingUnitType ? `Edit (${editingUnitType.code})` : "Add Unit Typology Master"}
                </h3>
                <button onClick={() => setUnitTypeModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                  <XMarkIcon className="size-5" />
                </button>
              </div>

              <form onSubmit={handleSaveUnitType} className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">
                    Configuration Code *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 2BHK-720 or 3BHK-LUX"
                    value={unitTypeForm.code}
                    onChange={(e) => setUnitTypeForm({ ...unitTypeForm, code: e.target.value.toUpperCase() })}
                    className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3.5 py-2 text-sm font-mono uppercase"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">
                    Display Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 2 BHK Premium East Facing"
                    value={unitTypeForm.name}
                    onChange={(e) => setUnitTypeForm({ ...unitTypeForm, name: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3.5 py-2 text-sm"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">Category</label>
                    <Select
                      value={unitTypeForm.category}
                      onChange={(e) => setUnitTypeForm({ ...unitTypeForm, category: e.target.value as "RES" | "COM" })}
                      className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3 py-2 text-sm"
                    >
                      <option value="RES">Residential</option>
                      <option value="COM">Commercial</option>
                    </Select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">
                      Carpet Area (sq ft)
                    </label>
                    <input
                      type="number"
                      required
                      min={50}
                      step="0.01"
                      value={unitTypeForm.defaultCarpetArea}
                      onChange={(e) => setUnitTypeForm({ ...unitTypeForm, defaultCarpetArea: Number(e.target.value) })}
                      className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3 py-2 text-sm font-mono"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-3 pt-4 border-t dark:border-dark-700">
                  <Button variant="outlined" onClick={() => setUnitTypeModalOpen(false)}>
                    Cancel
                  </Button>
                  <Button color="primary" type="submit" disabled={savingUnitType}>
                    {savingUnitType ? "Saving..." : editingUnitType ? "Update Typology" : "Save Typology"}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* 4. Single Unit Add / Edit Modal */}
        {unitModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-2xs">
            <div className="bg-white dark:bg-dark-800 rounded-3xl border border-slate-200 dark:border-dark-700 w-full max-w-lg shadow-2xl p-6 space-y-4">
              <div className="flex items-center justify-between border-b pb-3 dark:border-dark-700">
                <h3 className="text-base font-bold text-slate-900 dark:text-dark-100">
                  {editingUnit ? `Edit Unit (${editingUnit.unitNo})` : "Add Single Unit"}
                </h3>
                <button onClick={() => setUnitModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                  <XMarkIcon className="size-5" />
                </button>
              </div>

              <form onSubmit={handleSaveUnit} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">Wing *</label>
                    <Select
                      value={unitForm.wingId}
                      onChange={(e) => {
                        const newWingId = Number(e.target.value);
                        const firstFl = floors.find((f) => f.wingId === newWingId);
                        setUnitForm({ ...unitForm, wingId: newWingId, floorId: firstFl?.id || 0 });
                      }}
                      className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3 py-2 text-sm"
                    >
                      {wings.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">Floor *</label>
                    <Select
                      value={unitForm.floorId}
                      onChange={(e) => setUnitForm({ ...unitForm, floorId: Number(e.target.value) })}
                      className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3 py-2 text-sm"
                    >
                      {floors
                        .filter((f) => f.wingId === unitForm.wingId)
                        .map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.name} (Lvl {f.levelNo})
                          </option>
                        ))}
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">Unit Number *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. 501"
                      value={unitForm.unitNo}
                      onChange={(e) => setUnitForm({ ...unitForm, unitNo: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3 py-2 text-sm font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">Typology *</label>
                    <Select
                      value={unitForm.unitTypeId}
                      onChange={(e) => {
                        const utId = Number(e.target.value);
                        const utObj = unitTypes.find((t) => t.id === utId);
                        setUnitForm({
                          ...unitForm,
                          unitTypeId: utId,
                          carpetArea: utObj?.defaultCarpetArea ? Number(utObj.defaultCarpetArea) : unitForm.carpetArea,
                        });
                      }}
                      className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3 py-2 text-sm"
                    >
                      {unitTypes.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.code} - {t.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">Carpet Area</label>
                    <input
                      type="number"
                      step="0.01"
                      value={unitForm.carpetArea}
                      onChange={(e) => setUnitForm({ ...unitForm, carpetArea: Number(e.target.value) })}
                      className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3 py-1.5 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">Balcony</label>
                    <input
                      type="number"
                      step="0.01"
                      value={unitForm.balconyArea}
                      onChange={(e) => setUnitForm({ ...unitForm, balconyArea: Number(e.target.value) })}
                      className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3 py-1.5 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">Facing</label>
                    <input
                      type="text"
                      placeholder="e.g. East"
                      value={unitForm.facing}
                      onChange={(e) => setUnitForm({ ...unitForm, facing: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3 py-1.5 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">Base Rate (₹)</label>
                    <input
                      type="number"
                      value={unitForm.baseRate}
                      onChange={(e) => setUnitForm({ ...unitForm, baseRate: Number(e.target.value) })}
                      className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3 py-1.5 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">Floor Rise (₹)</label>
                    <input
                      type="number"
                      value={unitForm.floorRiseRate}
                      onChange={(e) => setUnitForm({ ...unitForm, floorRiseRate: Number(e.target.value) })}
                      className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3 py-1.5 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">PLC Amount (₹)</label>
                    <input
                      type="number"
                      value={unitForm.plcAmount}
                      onChange={(e) => setUnitForm({ ...unitForm, plcAmount: Number(e.target.value) })}
                      className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3 py-1.5 text-sm font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">Unit Status</label>
                  <Select
                    value={unitForm.status}
                    onChange={(e) => setUnitForm({ ...unitForm, status: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3 py-2 text-sm"
                  >
                    <option value="available">Available</option>
                    <option value="hold">On Hold</option>
                    <option value="blocked">Blocked</option>
                    <option value="booked">Booked</option>
                  </Select>
                </div>

                <div className="flex items-center justify-end gap-3 pt-4 border-t dark:border-dark-700">
                  <Button variant="outlined" onClick={() => setUnitModalOpen(false)}>
                    Cancel
                  </Button>
                  <Button color="primary" type="submit" disabled={savingUnit}>
                    {savingUnit ? "Saving..." : editingUnit ? "Update Unit" : "Create Unit"}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* 5. Bulk Units Generator Modal */}
        {bulkUnitsModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-2xs">
            <div className="bg-white dark:bg-dark-800 rounded-3xl border border-slate-200 dark:border-dark-700 w-full max-w-3xl max-h-[90vh] overflow-y-auto shadow-2xl p-6 space-y-4">
              <div className="flex items-center justify-between border-b pb-3 dark:border-dark-700">
                <h3 className="text-base font-bold text-slate-900 dark:text-dark-100 flex items-center gap-2">
                  <Squares2X2Icon className="size-5 text-primary-600" />
                  Bulk Generate Units for Wing
                </h3>
                <button onClick={() => setBulkUnitsModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                  <XMarkIcon className="size-5" />
                </button>
              </div>
              <p className="text-xs text-slate-500">
                Add one or more unit configurations per floor (e.g. 2× 1BHK + 2× 2BHK + 1× 3BHK). Units are numbered sequentially per floor (e.g. 101, 102, 103...).
              </p>

              <form onSubmit={handleBulkGenerateUnits} className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="col-span-2 sm:col-span-1">
                    <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">Target Wing *</label>
                    <Select
                      value={bulkUnitsForm.wingId || (wings[0]?.id || 0)}
                      onChange={(e) => setBulkUnitsForm({ ...bulkUnitsForm, wingId: Number(e.target.value) })}
                      className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3 py-1.5 text-sm"
                    >
                      {wings.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name} ({w.totalFloors} Flrs)
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">Start Floor</label>
                    <input
                      type="number"
                      min={0}
                      value={bulkUnitsForm.startFloor}
                      onChange={(e) => setBulkUnitsForm({ ...bulkUnitsForm, startFloor: Number(e.target.value) })}
                      className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3 py-1.5 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">End Floor</label>
                    <input
                      type="number"
                      min={0}
                      value={bulkUnitsForm.endFloor}
                      onChange={(e) => setBulkUnitsForm({ ...bulkUnitsForm, endFloor: Number(e.target.value) })}
                      className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3 py-1.5 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">Floor Rise (₹/flr)</label>
                    <input
                      type="number"
                      value={bulkUnitsForm.floorRiseRate}
                      onChange={(e) => setBulkUnitsForm({ ...bulkUnitsForm, floorRiseRate: Number(e.target.value) })}
                      className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3 py-1.5 text-sm font-mono"
                    />
                  </div>
                </div>

                {/* Per-Floor Configuration Mix */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-700 dark:text-dark-300">
                      Configurations Per Floor ({bulkUnitsForm.configs.reduce((sum, c) => sum + (Number(c.count) || 0), 0)} units/floor)
                    </label>
                    <Button
                      type="button"
                      variant="outlined"
                      size="sm"
                      onClick={() =>
                        setBulkUnitsForm((prev) => ({
                          ...prev,
                          configs: [
                            ...prev.configs,
                            {
                              unitTypeId: unitTypes[prev.configs.length % Math.max(unitTypes.length, 1)]?.id || 0,
                              count: 1,
                              carpetArea: Number(unitTypes[prev.configs.length % Math.max(unitTypes.length, 1)]?.defaultCarpetArea || 650),
                              balconyArea: 50,
                              baseRate: 26000,
                              facing: "East",
                            },
                          ],
                        }))
                      }
                    >
                      + Add Configuration
                    </Button>
                  </div>

                  <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                    {bulkUnitsForm.configs.map((cfg, idx) => (
                      <div
                        key={idx}
                        className="grid grid-cols-12 gap-2 items-end p-2.5 rounded-xl border border-slate-200 dark:border-dark-600 bg-slate-50/70 dark:bg-dark-750"
                      >
                        <div className="col-span-12 sm:col-span-3">
                          <label className="text-[11px] font-medium text-slate-500 block mb-1">Typology *</label>
                          <Select
                            value={cfg.unitTypeId || (unitTypes[0]?.id || 0)}
                            onChange={(e) => {
                              const nextTypeId = Number(e.target.value);
                              const matchedType = unitTypes.find((t) => t.id === nextTypeId);
                              setBulkUnitsForm((prev) => ({
                                ...prev,
                                configs: prev.configs.map((item, i) =>
                                  i === idx
                                    ? {
                                        ...item,
                                        unitTypeId: nextTypeId,
                                        carpetArea: matchedType?.defaultCarpetArea
                                          ? Number(matchedType.defaultCarpetArea)
                                          : item.carpetArea,
                                      }
                                    : item
                                ),
                              }));
                            }}
                            className="w-full rounded-lg border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-2 py-1.5 text-xs"
                          >
                            {unitTypes.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.code} - {t.name}
                              </option>
                            ))}
                          </Select>
                        </div>

                        <div className="col-span-4 sm:col-span-2">
                          <label className="text-[11px] font-medium text-slate-500 block mb-1">Qty / Flr</label>
                          <input
                            type="number"
                            min={1}
                            max={20}
                            value={cfg.count}
                            onChange={(e) =>
                              setBulkUnitsForm((prev) => ({
                                ...prev,
                                configs: prev.configs.map((item, i) =>
                                  i === idx ? { ...item, count: Number(e.target.value) } : item
                                ),
                              }))
                            }
                            className="w-full rounded-lg border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-2 py-1.5 text-xs font-mono"
                          />
                        </div>

                        <div className="col-span-4 sm:col-span-2">
                          <label className="text-[11px] font-medium text-slate-500 block mb-1">Carpet (sqft)</label>
                          <input
                            type="number"
                            min={1}
                            value={cfg.carpetArea}
                            onChange={(e) =>
                              setBulkUnitsForm((prev) => ({
                                ...prev,
                                configs: prev.configs.map((item, i) =>
                                  i === idx ? { ...item, carpetArea: Number(e.target.value) } : item
                                ),
                              }))
                            }
                            className="w-full rounded-lg border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-2 py-1.5 text-xs font-mono"
                          />
                        </div>

                        <div className="col-span-4 sm:col-span-2">
                          <label className="text-[11px] font-medium text-slate-500 block mb-1">Rate (₹)</label>
                          <input
                            type="number"
                            min={0}
                            value={cfg.baseRate}
                            onChange={(e) =>
                              setBulkUnitsForm((prev) => ({
                                ...prev,
                                configs: prev.configs.map((item, i) =>
                                  i === idx ? { ...item, baseRate: Number(e.target.value) } : item
                                ),
                              }))
                            }
                            className="w-full rounded-lg border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-2 py-1.5 text-xs font-mono"
                          />
                        </div>

                        <div className="col-span-10 sm:col-span-2">
                          <label className="text-[11px] font-medium text-slate-500 block mb-1">Facing</label>
                          <Select
                            value={cfg.facing}
                            onChange={(e) =>
                              setBulkUnitsForm((prev) => ({
                                ...prev,
                                configs: prev.configs.map((item, i) =>
                                  i === idx ? { ...item, facing: e.target.value } : item
                                ),
                              }))
                            }
                            className="w-full rounded-lg border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-2 py-1.5 text-xs"
                          >
                            {["East", "West", "North", "South", "North-East", "North-West", "South-East", "South-West"].map((dir) => (
                              <option key={dir} value={dir}>
                                {dir}
                              </option>
                            ))}
                          </Select>
                        </div>

                        <div className="col-span-2 sm:col-span-1 flex justify-end">
                          {bulkUnitsForm.configs.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setBulkUnitsForm((prev) => ({
                                  ...prev,
                                  configs: prev.configs.filter((_, i) => i !== idx),
                                }))
                              }
                              className="p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg"
                              title="Remove configuration"
                            >
                              <TrashIcon className="size-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {(() => {
                  const floorCount = Math.max(0, bulkUnitsForm.endFloor - bulkUnitsForm.startFloor + 1);
                  const unitsPerFlr = bulkUnitsForm.configs.reduce((sum, c) => sum + (Number(c.count) || 0), 0);
                  const totalUnits = floorCount * unitsPerFlr;
                  return (
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-dark-750 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-2">
                      <span>
                        Will generate{" "}
                        <span className="font-bold text-slate-800 dark:text-dark-200">{totalUnits} units</span>{" "}
                        ({unitsPerFlr}/floor × {floorCount} floors) with status &quot;available&quot;.
                      </span>
                      {unitsPerFlr > 0 && (
                        <span className="font-mono text-[11px] text-slate-600 dark:text-dark-300">
                          Floor {bulkUnitsForm.startFloor}: {bulkUnitsForm.startFloor}01–{bulkUnitsForm.startFloor}{String(unitsPerFlr).padStart(2, "0")}
                        </span>
                      )}
                    </div>
                  );
                })()}

                <div className="flex items-center justify-end gap-3 pt-4 border-t dark:border-dark-700">
                  <Button variant="outlined" onClick={() => setBulkUnitsModalOpen(false)}>
                    Cancel
                  </Button>
                  <Button color="primary" type="submit" disabled={generatingUnits}>
                    {generatingUnits ? "Generating Units..." : "Generate Units"}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* 6. Single Parking Slot Modal */}
        {parkingSlotModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-2xs">
            <div className="bg-white dark:bg-dark-800 rounded-3xl border border-slate-200 dark:border-dark-700 w-full max-w-md shadow-2xl p-6 space-y-4">
              <div className="flex items-center justify-between border-b pb-3 dark:border-dark-700">
                <h3 className="text-base font-bold text-slate-900 dark:text-dark-100">
                  {editingParkingSlot ? `Edit Bay (${editingParkingSlot.slotNo})` : "Add Single Parking Bay"}
                </h3>
                <button onClick={() => setParkingSlotModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                  <XMarkIcon className="size-5" />
                </button>
              </div>

              <form onSubmit={handleSaveParkingSlot} className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">
                    Bay Number / Code *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. P-ST-01"
                    value={parkingSlotForm.slotNo}
                    onChange={(e) => setParkingSlotForm({ ...parkingSlotForm, slotNo: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3.5 py-2 text-sm font-mono font-bold"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">Bay Type</label>
                    <Select
                      value={parkingSlotForm.type}
                      onChange={(e) => setParkingSlotForm({ ...parkingSlotForm, type: e.target.value as any })}
                      className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3 py-2 text-sm"
                    >
                      <option value="stilt">Stilt</option>
                      <option value="open">Open</option>
                      <option value="podium">Podium</option>
                      <option value="basement">Basement</option>
                      <option value="tower">Tower</option>
                    </Select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">Standard Price (₹)</label>
                    <input
                      type="number"
                      required
                      value={parkingSlotForm.price}
                      onChange={(e) => setParkingSlotForm({ ...parkingSlotForm, price: Number(e.target.value) })}
                      className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3 py-2 text-sm font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">Status</label>
                  <Select
                    value={parkingSlotForm.status}
                    onChange={(e) => setParkingSlotForm({ ...parkingSlotForm, status: e.target.value as any })}
                    className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3 py-2 text-sm"
                  >
                    <option value="available">Available</option>
                    <option value="hold">On Hold</option>
                    <option value="booked">Booked</option>
                  </Select>
                </div>

                <div className="flex items-center justify-end gap-3 pt-4 border-t dark:border-dark-700">
                  <Button variant="outlined" onClick={() => setParkingSlotModalOpen(false)}>
                    Cancel
                  </Button>
                  <Button color="primary" type="submit" disabled={savingParkingSlot}>
                    {savingParkingSlot ? "Saving..." : editingParkingSlot ? "Update Bay" : "Create Bay"}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* 7. Batch Generate Parking Bays Modal */}
        {parkingBatchModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-2xs">
            <div className="bg-white dark:bg-dark-800 rounded-3xl border border-slate-200 dark:border-dark-700 w-full max-w-md shadow-2xl p-6 space-y-4">
              <div className="flex items-center justify-between border-b pb-3 dark:border-dark-700">
                <h3 className="text-base font-bold text-slate-900 dark:text-dark-100 flex items-center gap-2">
                  <TruckIcon className="size-5 text-primary-600" />
                  Batch Generate Parking Bays
                </h3>
                <button onClick={() => setParkingBatchModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                  <XMarkIcon className="size-5" />
                </button>
              </div>

              <form onSubmit={handleBatchGenerateParking} className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">Parking Type</label>
                  <Select
                    value={parkingBatchForm.type}
                    onChange={(e) => {
                      const nextType = e.target.value as "open" | "stilt" | "podium" | "basement" | "tower";
                      const defaultPrefixes: Record<string, string> = {
                        stilt: "P-ST",
                        open: "P-OP",
                        podium: "P-PD",
                        basement: "P-BS",
                        tower: "P-TW",
                      };
                      const isDefaultPrefix = Object.values(defaultPrefixes).includes(parkingBatchForm.prefix);
                      setParkingBatchForm({
                        ...parkingBatchForm,
                        type: nextType,
                        prefix: isDefaultPrefix ? defaultPrefixes[nextType] : parkingBatchForm.prefix,
                      });
                    }}
                    className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3.5 py-2 text-sm"
                  >
                    <option value="stilt">Stilt Parking</option>
                    <option value="open">Open Parking</option>
                    <option value="podium">Podium Parking</option>
                    <option value="basement">Basement Parking</option>
                    <option value="tower">Tower Parking</option>
                  </Select>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">Prefix</label>
                    <input
                      type="text"
                      value={parkingBatchForm.prefix}
                      onChange={(e) => setParkingBatchForm({ ...parkingBatchForm, prefix: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3 py-1.5 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">From #</label>
                    <input
                      type="number"
                      min={1}
                      value={parkingBatchForm.from}
                      onChange={(e) => setParkingBatchForm({ ...parkingBatchForm, from: Number(e.target.value) })}
                      className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3 py-1.5 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">To #</label>
                    <input
                      type="number"
                      min={1}
                      value={parkingBatchForm.to}
                      onChange={(e) => setParkingBatchForm({ ...parkingBatchForm, to: Number(e.target.value) })}
                      className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3 py-1.5 text-sm font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 dark:text-dark-300 block mb-1">Standard Price (₹)</label>
                  <input
                    type="number"
                    value={parkingBatchForm.price}
                    onChange={(e) => setParkingBatchForm({ ...parkingBatchForm, price: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 px-3 py-2 text-sm font-mono"
                  />
                </div>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-dark-750 text-xs text-slate-500">
                  Will generate{" "}
                  <span className="font-bold text-slate-800 dark:text-dark-200">
                    {Math.max(0, parkingBatchForm.to - parkingBatchForm.from + 1)} slots
                  </span>{" "}
                  named {parkingBatchForm.prefix}-{String(parkingBatchForm.from).padStart(2, "0")} to{" "}
                  {parkingBatchForm.prefix}-{String(parkingBatchForm.to).padStart(2, "0")}.
                </div>

                {parkingSlots.length > 0 && (
                  <label className="flex items-start gap-2.5 p-3 rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/20 cursor-pointer text-xs">
                    <input
                      type="checkbox"
                      checked={parkingBatchForm.replaceExisting}
                      onChange={(e) =>
                        setParkingBatchForm({ ...parkingBatchForm, replaceExisting: e.target.checked })
                      }
                      className="mt-0.5 rounded border-amber-400 text-amber-600 focus:ring-amber-500"
                    />
                    <span className="text-amber-900 dark:text-amber-200">
                      <strong className="block">Delete all {parkingSlots.length} existing parking bays first</strong>
                      <span className="text-[11px] text-amber-700 dark:text-amber-300">
                        Clears all current non-booked parking bays for this project before generating the new batch.
                      </span>
                    </span>
                  </label>
                )}

                <div className="flex items-center justify-end gap-3 pt-4 border-t dark:border-dark-700">
                  <Button variant="outlined" onClick={() => setParkingBatchModalOpen(false)}>
                    Cancel
                  </Button>
                  <Button color="primary" type="submit" disabled={generatingParking}>
                    {generatingParking
                      ? "Processing..."
                      : parkingBatchForm.replaceExisting
                      ? "Delete & Regenerate Bays"
                      : "Create Parking Slots"}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </Page>
  );
}
