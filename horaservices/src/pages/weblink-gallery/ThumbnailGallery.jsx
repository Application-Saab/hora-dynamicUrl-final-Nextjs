// ThumbnailGallery.js
"use client";
import React, {
  useEffect,
  useState,
  useCallback,
  useMemo,
  useRef,
} from "react";
import Image from "next/image";
import "./gallery.css"; // Ensure this path is correct
import { BASE_URL, CAPSULE_LIKE_TOGGLE } from "@/utils/apiconstants";
import HeaderCards from "@/components/Gallery/HeaderCards";
import share from "../../assets/share.svg";
import multiGroup from "../../assets/multiGroup.svg";
import plusVector from "../../assets/plusVector.svg";
import downloadVector from "../../assets/downloadVector.svg";
import shareVector from "../../assets/shareVector.svg";
import deleteVector from "../../assets/deleteVector.svg";
import HeaderCardsFlashLoader from "@/components/Gallery/HeaderCardsFlashLoader";
import {
  MEDIA_WORKER_URL,
  GENERATE_CAPSULE_LINK,
} from "../../utils/apiconstants";
import CommonImagePopup from "@/components/CommonImagePopup";
import refreshIcon from "../../assets/refreshIcon.svg";
import unLike from "../../assets/unLike.svg";
import whiteShareIcon from "../../assets/whiteShareIcon.svg";
import like from "../../assets/like.svg";
import { createPendingUploadsDb } from "@/utils/pendingUploadsDb";
import ImageGrid from "@/components/image-galleries/ImageGrid";
import AddToFolderPopup from "@/components/image-galleries/AddToFolderPopup";
import {
  assignToSubfolder,
  getImagesbyFolderName,
  trackActivity,
  trackGalleryView,
  trackFolderClick,
  trackDevice,
  createSubfolder,
} from "@/services/weblinkServices";
import { downloadFile } from "@/utils/downloadFile";
import emptyFolder from "../../assets/emptyFolder.svg";
import PaginationControls from "./capsulePagination";
import { IoIosCloudDone } from "react-icons/io";
import Lock from "../../assets/Lock.svg";
import Lock2 from "../../assets/Lock2.svg";
import deleteVector2 from "../../assets/deleteVector2.svg";
import camera from "../../assets/camera.svg";
import unLike2 from "../../assets/unLike2.svg";
import save from "../../assets/save.svg";
import folder from "../../assets/folder.svg";
import bannerBg from "../../assets/bannerBg.png";
import qr from "../../assets/qr.svg";
import share2 from "../../assets/share2.svg";
import users from "../../assets/users.svg";
import gallery from "../../assets/gallery.svg";
import folder2 from "../../assets/folder2.svg";
import VenueShareImgPopup from "../../assets/share_venue_image_popup.svg"
import lockerBannerimage from "../../assets/lockerBanner.svg";
import LockerPopup from "@/components/image-galleries/LockerPopup";
import Router from "next/router";

import {
  deleteFromOPFS,
  getFileFromOPFS,
  getPreviewFromOPFS,
  saveFileToOPFS,
} from "@/utils/opfsUploadStore";
import capsuleTopBanner from "../../assets/capsuleTopBanner.svg";
import guest from "../../assets/Guest.svg";
import GuestBanner from "../../assets/GuestBanner.svg";
import FolderBanner from "../../assets/FolderBanner.svg";
import FaceRecognitionBanner from "../../assets/FaceRecognitionBanner.svg";
import MyPhotos2 from "../../assets/MyPhotos2.svg";
import imageBox from "../../assets/imageBox.png";
import LoginModal from "@/components/wonderland/common/login/LoginModal";
import ArrowImg from "../../assets/backarrow.svg";
import { fetchWithError } from "@/utils/fetchWithError";
import axiosApi from "@/utils/axiosApi";
import {
  safeGetItem,
  safeGetSessionItem,
  safeSetSessionItem,
} from "@/utils/safeStorage";
import VenueImagePopup from "@/components/Venue/VenueImagePopup/VenueImagePopup";

const WEBLINK_OPFS_ROOT_DIR = "weblink-temp-uploads";
const weblinkUploadsDb = createPendingUploadsDb({
  dbName: "WeblinkGalleryUploads",
  storeName: "pending",
  version: 1,
  indexes: [
    { name: "galleryKey", keyPath: "galleryKey" },
    { name: "status", keyPath: "status" },
  ],
});

const ThumbnailGallery = ({
  folderName,
  galleryId,
  showInternalTitle = true,
  handleShareicon,
}) => {
  const [allThumbnails, setAllThumbnails] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedIndex, setSelectedIndex] = useState(null);
  const [isSearching, setIsSearching] = useState(false);
  const [subFolders, setSubFolders] = useState([]);
  const [activeSubFolderId, setActiveSubFolderId] = useState(null);
  const [selectedImages, setSelectedImages] = useState([]);
  const [isEditing, setIsEditing] = useState(false);
  const [initialSubfolderImages, setInitialSubfolderImages] = useState([]);
  const addMoreImagesRef = useRef(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [isLogin, setIsLogin] = useState(false);
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [showActionMenu, setShowActionMenu] = useState(false);
  const [number, setNumber] = useState("");
  const [showAddToFolderPopup, setShowAddToFolderPopup] = useState(false);
  const [folderSelection, setFolderSelection] = useState([]);
  const [initialPopupFolders, setInitialPopupFolders] = useState([]);
  const [showCreateFolderPopup, setShowCreateFolderPopup] = useState(false);
  const [pendingAssignImageId, setPendingAssignImageId] = useState(null);
  const [localPhoneNumber, setLocalPhoneNumber] = useState("");
  const [localUserId, setLocalUserId] = useState("");
  const [matchedKeys, setMatchedKeys] = useState([]);
  const [activeTab, setActiveTab] = useState("all");
  const [isPrivateFolder, setIsPrivateFolder] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [resolvedFolderName, setResolvedFolderName] = useState("");
  const [customerId, setCustomerId] = useState("");
  const isSearchMode = isSearching && matchedKeys.length > 0;
  const [isActualMyPhotos, setIsActualMyPhotos] = useState(false);
  const myPhotosFolder = subFolders.find((sf) => sf.type === "my_photos");
  const privateLocker = useMemo(
    () =>
      subFolders.find(
        (sf) =>
          sf.type === "others" &&
          // sf.userId === localUserId &&
          sf.isLocker === true,
      ),
    [subFolders, localUserId],
  );
  const isMyPhotosTabActive =
    activeTab === (myPhotosFolder?._id || "my-photos");
  const isSearchActive = isMyPhotosTabActive && isSearching;
  const [isStreamSearching, setIsStremSearching] = useState(false);
  const [rawPhoneNumber, setRawPhoneNumber] = useState(null);
  const actionMenuRef = useRef(null);
  const [mainFolderId, setMainFolderId] = useState(null);
  const [shortCode, setShortCode] = useState(null);
  const generatingRef = useRef(false);
  const [isRefreshShow, setIsRefreshShow] = useState(false);
  const [isEditingDP, setIsEditingDP] = useState(false);
  const [showCameraPopup, setShowCameraPopup] = useState(false);
  const [capturedImage, setCapturedImage] = useState(null);
  const [likedImages, setLikedImages] = useState({});
  const [viewedBy, setViewedBy] = useState([]);
  const [showExitPopup, setShowExitPopup] = useState(false);
  const [showGuestModal, setShowGuestModal] = useState(false);
  const [guestData, setGuestData] = useState([]);
  const [showFloatingBtn, setShowFloatingBtn] = useState(false);
  const buttonsRef = useRef(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [isMobileOrTablet, setIsMobileOrTablet] = useState(false);
  const [deviceTracking, setDeviceTracking] = useState(null);
  const [isAddingToLocker, setIsAddingToLocker] = useState(false);
  const [showLockerPopup, setShowLockerPopup] = useState(false);
  const [pendingLockerImage, setPendingLockerImage] = useState(null);
  const [capsuleBannerImageurl, setCapsulebannerImageurl] = useState("");
  const [isBannerLoading, setIsBannerLoading] = useState(true);
  const [isIosTestingLink, setIsIosTestingLink] = useState(false);
  const [selectForBanner, setSelectForBanner] = useState(false);
  const [ eventName, setEventName] = useState("");
  const [eventDate, setEventDate] = useState("");
  const bannerRef = useRef(null);

  const bannerSrc = capsuleBannerImageurl || capsuleTopBanner;
  useEffect(() => {
    if (bannerSrc) {
      setIsBannerLoading(true);
    }
    if (bannerRef.current && bannerRef.current.complete) {
      setIsBannerLoading(false);
    }

    const timer = setTimeout(() => {
      setIsBannerLoading(false);
    }, 3000);

    return () => clearTimeout(timer);
  }, [bannerSrc]);

  const handleImageLoad = () => {
    setIsBannerLoading(false);
  };

  useEffect(() => {
    try {
      const keysToRemove = [];
      for (let i = 0; i < sessionStorage.length; i++) {
        const key = sessionStorage.key(i);
        if (key && key.startsWith("video_item_")) keysToRemove.push(key);
      }
      keysToRemove.forEach((k) => sessionStorage.removeItem(k));
      sessionStorage.removeItem("video_subfolders");
    } catch (e) {
      console.error("Video session cleanup failed:", e);
    }
  }, []);

  const [snackbar, setSnackbar] = useState({
    show: false,
    message: "Image downloaded successfully",
  });

  const snackbarTimeout = useRef(null);

  const showSnackbar = (message) => {
    setSnackbar({
      show: true,
      message,
    });

    if (snackbarTimeout.current) {
      clearTimeout(snackbarTimeout.current);
    }

    snackbarTimeout.current = setTimeout(() => {
      setSnackbar({
        show: false,
        message: "",
      });
    }, 5000);
  };

  // iOS Mobile Detection
  useEffect(() => {
    const detectIOSMobile = () => {
      if (typeof navigator !== "undefined") {
        // Basic check for iPhone, iPad, iPod.
        // iPadOS 13+ might report as 'MacIntel' but will have touch capabilities.
        // For "iOS mobile", we primarily care about iPhone/iPod. iPads might be considered tablets.
        // Sticking to a simpler check for 'iPhone' or 'iPod' for "mobile" specificity.
        return /iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
      }
      return false;
    };
    setIsMobileOrTablet(detectIOSMobile());
  }, []);

  // Dynamic ITEMS_PER_PAGE (primarily for mobile/tablets due to pagination)
  const getItemsPerPage = useCallback(() => {
    if (typeof window === "undefined") return 12; // Default for SSR or if window is not available
    if (isMobileOrTablet) {
      return 24;
    }
    return 24; // Fallback
  }, [isMobileOrTablet]); // Re-evaluate if isMobileOrTablet changes

  const [ITEMS_PER_PAGE, setItemsPerPage] = useState(getItemsPerPage());

  useEffect(() => {
    const handleResize = () => {
      setItemsPerPage(getItemsPerPage());
    };
    if (isMobileOrTablet) {
      // Only listen to resize for ITEMS_PER_PAGE if on iOS mobile
      window.addEventListener("resize", handleResize);
      return () => window.removeEventListener("resize", handleResize);
    }
  }, [isMobileOrTablet, getItemsPerPage]);

  const getInitial = (guest) => {
    const name = guest.name || guest.firstName || guest.phone || "";

    return name.trim().charAt(0).toUpperCase();
  };

  const getColor = (id) => {
    const colors = ["#ED9D58", "#C689BF", "#7EBDCB", "#EEBE5C", "#6BB266"];
    let hash = 0;

    for (let i = 0; i < id.length; i++) {
      hash = id.charCodeAt(i) + ((hash << 5) - hash);
    }

    return colors[Math.abs(hash) % colors.length];
  };

  const uploadingRef = useRef(false);
  const galleryKey = useMemo(
    () => `${resolvedFolderName || ""}__${customerId || ""}`,
    [resolvedFolderName, customerId],
  );

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        actionMenuRef.current &&
        !actionMenuRef.current.contains(event.target)
      ) {
        setShowActionMenu(false);
      }
    };

    if (showActionMenu) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [showActionMenu]);

  useEffect(() => {
    if (matchedKeys?.length > 0 || myPhotosFolder) {
      setIsEditing(false);
    }
  }, [matchedKeys, myPhotosFolder]);

  const handleCreateGalleryShortCode = async (retryCount = 0) => {
    if (!mainFolderId) return;
    if (generatingRef.current) return;

    try {
      generatingRef.current = true;

      const response = await axiosApi.post(
        `${BASE_URL}${GENERATE_CAPSULE_LINK}/${mainFolderId}`,
      );

      if (response?.data?.success) {
        setShortCode(response?.data?.shortCode);
        generatingRef.current = false;
      } else {
        throw new Error("Backend success status is false");
      }
    } catch (err) {
      console.error("Generate gallery short code error:", err);

      if (retryCount < 3) {
        const retryDelay = (retryCount + 1) * 2000;
        setTimeout(() => {
          generatingRef.current = false;
          handleCreateGalleryShortCode(retryCount + 1);
        }, retryDelay);
      } else {
        generatingRef.current = false;
      }
    }
  };

  useEffect(() => {
    if (!mainFolderId) return;
    if (shortCode) return;

    handleCreateGalleryShortCode();
  }, [mainFolderId]);

  const handleImageShare = async (imageUrl, id) => {
    if (!imageUrl) return;

    if (navigator.share) {
      try {
        await navigator.share({
          title: "Photo",
          text: "Check out this photo!",
          url: imageUrl,
        });
        trackActivity(id, "share");
      } catch (error) {
        console.error("Error sharing image:", error);
      }
    } else {
      await navigator.clipboard.writeText(imageUrl);
      alert("Image link copied!");
    }
  };

  const handleAddToFolderSubmit = async () => {
    if (usableFolders.length === 0) {
      setPendingAssignImageId(currentImage?._id);

      setShowAddToFolderPopup(false);
      setShowCreateFolderPopup(true);
      return;
    }

    if (!currentImage?._id) return;

    const toAdd = folderSelection.filter(
      (id) => !initialPopupFolders.includes(id),
    );
    const toRemove = initialPopupFolders.filter(
      (id) => !folderSelection.includes(id),
    );

    fetchWithError(`${BASE_URL}/api/internal/assign-to-subfolder`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        subFolderId: folderSelection,
        addImageIds: toAdd.length ? [currentImage._id] : [],
        removeImageIds: toRemove.length ? [currentImage._id] : [],
      }),
    })
      .then(() => {
        setAllThumbnails((prev) =>
          prev.map((img) =>
            img._id === currentImage._id
              ? { ...img, folderIds: folderSelection }
              : img,
          ),
        );

        setShowAddToFolderPopup(false);
        setIsEditing(false);
      })
      .catch((error) => {
        console.error(error);
      });
  };

  useEffect(() => {
    setMounted(true);
    const loggedIn = safeGetItem("isLoggedIn") == "true";
    setIsLogin(loggedIn);
    setIsLoginOpen(!loggedIn);
    setAuthChecked(true);
  }, []);

  useEffect(() => {
    const mobileNumber = safeGetItem("mobileNumber");
    const userId = safeGetItem("userID");
    setLocalPhoneNumber(mobileNumber);
    setLocalUserId(userId);
  }, []);

  const handleSelectImage = (id) => {
    if (selectedImages.includes(id)) {
      setSelectedImages((prev) => prev.filter((item) => item !== id));
    } else {
      setSelectedImages((prev) => [...prev, id]);
    }
  };

  useEffect(() => {
    if (selectedIndex !== null) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }

    return () => {
      document.body.style.overflow = "";
    };
  }, [selectedIndex]);

  const exitStageRef = useRef(0);
  const trapInstalledRef = useRef(false);

  const uiRef = useRef({});
  uiRef.current = {
    selectedIndex,
    showCameraPopup,
    showCreateFolderPopup,
    showGuestModal,
    showAddToFolderPopup,
    showLockerPopup,
  };

  useEffect(() => {
    const pushTrap = () =>
      window.history.pushState(
        { ...(window.history.state || {}), exitTrap: true },
        "",
        window.location.href,
      );

    if (!trapInstalledRef.current) {
      trapInstalledRef.current = true;
      pushTrap();
    }

    const gestureEvents = ["pointerup", "touchend", "click", "keydown"];
    let gestureDone = false;
    const onGesture = () => {
      if (gestureDone) return;
      gestureDone = true;
      gestureEvents.forEach((e) => window.removeEventListener(e, onGesture));
      if (exitStageRef.current === 0) pushTrap();
    };
    gestureEvents.forEach((e) =>
      window.addEventListener(e, onGesture, { passive: true }),
    );

    Router.beforePopState(() => false);

    const onPopState = () => {
      const ui = uiRef.current;

      if (ui.selectedIndex !== null) {
        setSelectedIndex(null);
        pushTrap();
        return;
      }
      if (ui.showCameraPopup) {
        setShowCameraPopup(false);
        pushTrap();
        return;
      }
      if (ui.showCreateFolderPopup) {
        setShowCreateFolderPopup(false);
        pushTrap();
        return;
      }
      if (ui.showGuestModal) {
        setShowGuestModal(false);
        pushTrap();
        return;
      }
      if (ui.showAddToFolderPopup) {
        setShowAddToFolderPopup(false);
        pushTrap();
        return;
      }
      if (ui.showLockerPopup) {
        setShowLockerPopup(false);
        setPendingLockerImage(null);
        pushTrap();
        return;
      }

      if (exitStageRef.current === 0) {
        exitStageRef.current = 1;
        setShowExitPopup(true);
        pushTrap();
        return;
      }

      Router.replace("/");
    };

    window.addEventListener("popstate", onPopState);

    return () => {
      window.removeEventListener("popstate", onPopState);
      gestureEvents.forEach((e) => window.removeEventListener(e, onGesture));
      Router.beforePopState(() => true);
    };
  }, []);

  const closeExitPopup = () => {
    setShowExitPopup(false);
  };

  useEffect(() => {
    if (!localUserId) return;

    const alreadyExists = guestData.some(
      (guest) => String(guest._id) === String(localUserId),
    );

    if (alreadyExists) return;

    const currentGuest = {
      _id: localUserId,
      name: safeGetItem("userName") || "",
      phone: localPhoneNumber || "",
      avatar: "",
    };

    setGuestData((prev) => [currentGuest, ...prev]);

    setViewedBy((prev) => {
      if (prev.includes(localUserId)) return prev;
      return [localUserId, ...prev];
    });
  }, [localUserId, localPhoneNumber]);

  const visibleThumbnails = useMemo(() => {
    const normalize = (val) => {
      return String(val ?? "")
        .trim()
        .toLowerCase();
    };

    const lockerId = privateLocker?._id;

    const isLockerImage = (img) =>
      lockerId && img.folderIds?.includes(lockerId);

    if (!isActualMyPhotos) {
      if (isEditing) {
        return allThumbnails.filter((img) => !isLockerImage(img));
      }
    }
    if (matchedKeys.length > 0 && (isMyPhotosTabActive || isSearchActive)) {
      const normalizedKeys = matchedKeys.map(normalize);

      return allThumbnails.filter((img) => {
        if (img.type !== "image") return false;

        return normalizedKeys.includes(normalize(img.thumbnailKey));
      });
    }

    if (lockerId && activeTab === lockerId) {
      return allThumbnails.filter((img) => img.folderIds?.includes(lockerId));
    }

    if (activeSubFolderId && activeSubFolderId !== lockerId) {
      return allThumbnails.filter(
        (img) =>
          img.folderIds?.includes(activeSubFolderId) && !isLockerImage(img),
      );
    }

    if (activeTab === "all" && lockerId) {
      return allThumbnails.filter((img) => !img.folderIds?.includes(lockerId));
    }

    if (matchedKeys.length > 0 && (isMyPhotosTabActive || isSearchActive)) {
      return allThumbnails.filter((img) =>
        matchedKeys.includes(img.thumbnailKey),
      );
    }

    if (isMyPhotosTabActive && myPhotosFolder) {
      return allThumbnails.filter(
        (img) =>
          img.folderIds?.includes(myPhotosFolder._id) && !isLockerImage(img),
      );
    }

    if (activeSubFolderId) {
      return allThumbnails.filter(
        (img) =>
          img.folderIds?.includes(activeSubFolderId) && !isLockerImage(img),
      );
    }

    return allThumbnails;
  }, [
    allThumbnails,
    matchedKeys,
    activeTab,
    isMyPhotosTabActive,
    isSearchActive,
    myPhotosFolder,
    activeSubFolderId,
    isEditing,
    isActualMyPhotos,
    privateLocker,
  ]);

  const popupImages = useMemo(() => {
    return visibleThumbnails.filter((img) => img.type !== "video");
  }, [visibleThumbnails]);

  const currentImage =
    selectedIndex !== null ? popupImages[selectedIndex] : null;
  const usableFolders = subFolders.filter(
    (sf) => sf.type !== "my_photos" && !sf.isLocker,
  );

  useEffect(() => {
    if (activeSubFolderId) {
      const ids = allThumbnails
        .filter((img) => img.folderIds?.includes(activeSubFolderId))
        .map((img) => img._id);

      setSelectedImages(ids);
      setInitialSubfolderImages(ids);
    }
  }, [activeSubFolderId, allThumbnails]);

  useEffect(() => {
    const fetchThumbnails = async () => {
      if (!folderName && !galleryId) {
        setAllThumbnails([]);
        setLoading(false);
        setError("Folder name or galleryId is missing.");
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const data = await getImagesbyFolderName({
          folderName,
          galleryId,
        });
        setSubFolders(data?.folders[0]?.subFolders || []);
        setMainFolderId(data?.folders[0]?._id || null);
        setViewedBy(data?.folders[0]?.viewedBy || []);
        setGuestData(data?.folders[0]?.guestDetails || []);
        setDeviceTracking(data?.folders[0]?.deviceTracking || []);
        setShortCode(data?.folders[0]?.shortCode || null);
        setCapsulebannerImageurl(data?.folders[0]?.capsuleBannerImageUrl);
        setCustomerId(data?.folders[0]?.customerId || "");
        setResolvedFolderName(data?.folders[0]?.folderName || "");
        setSelectForBanner(data?.folders[0]?.selectedForBanner || false);
        setEventName(data?.folders[0]?.eventName || "");
        setEventDate(data?.folders[0]?.eventDate || "");
        setIsIosTestingLink(data?.folders[0]?.isIosTestingLink || false);
        const fetchedThumbnails = (data.thumbnails || []).map(
          (thumb, index) => ({ ...thumb, stableKey: thumb._id || index }),
        );
        setAllThumbnails(fetchedThumbnails);
      } catch (fetchError) {
        console.error("Fetch thumbnails error:", fetchError);
        setError(fetchError.message);
      } finally {
        setLoading(false);
      }
    };
    fetchThumbnails();
  }, [folderName, galleryId]);

  // Adjust currentThumbnailsOnPage and totalPages based on isMobileOrTablet
  const { currentThumbnailsOnPage, totalPages } = useMemo(() => {
    if (isMobileOrTablet) {
      const total = Math.ceil(visibleThumbnails.length / ITEMS_PER_PAGE);
      const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
      const endIndex = startIndex + ITEMS_PER_PAGE;
      const currentItems = visibleThumbnails.slice(startIndex, endIndex);
      return { currentThumbnailsOnPage: currentItems, totalPages: total };
    } else {
      // Not iOS mobile: show all thumbnails, no pagination UI
      return { currentThumbnailsOnPage: visibleThumbnails, totalPages: 1 };
    }
  }, [visibleThumbnails, currentPage, ITEMS_PER_PAGE, isMobileOrTablet]);

  const handlePageChange = useCallback((pageNumber) => {
    setCurrentPage(pageNumber);
    // Scroll to top of gallery header after a short delay to allow UI to update
    setTimeout(() => {
      const galleryHeader = document.querySelector(".gallery-header");
      if (galleryHeader) {
        galleryHeader.scrollIntoView({ behavior: "smooth", block: "start" });
      } else {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    }, 100);
  }, []);

  useEffect(() => {
    const handleLoginChange = () => {
      const loggedIn = safeGetItem("isLoggedIn");
      const userId = safeGetItem("userID");

      if (loggedIn === "true" && userId) {
        setIsLogin(true);
        setLocalUserId(userId);
        setIsLoginOpen(false);
      }
    };

    window.addEventListener("loginStateChange", handleLoginChange);

    return () => {
      window.removeEventListener("loginStateChange", handleLoginChange);
    };
  }, []);
  useEffect(() => {
    if (!buttonsRef.current) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setShowFloatingBtn(!entry.isIntersecting);
      },
      {
        root: null,
        threshold: 0.1,
      },
    );

    observer.observe(buttonsRef.current);

    return () => observer.disconnect();
  }, [loading]);

  useEffect(() => {
    if (!mainFolderId || !localUserId) return;
    const params = new URLSearchParams(window.location.search);
    const fromPanel = params.get("fromPanel");

    // Agar panel se aaya hai toh API mat call karo
    if (fromPanel === "true") return;

    const isAlreadyViewed = viewedBy?.some((item) => {
      if (typeof item === "string") {
        return String(item) === String(localUserId);
      }

      if (item && typeof item === "object") {
        return (
          String(item?.userId) === String(localUserId) && item?.viewedAt != null
        );
      }

      return false;
    });

    if (!isAlreadyViewed) {
      trackGalleryView(localUserId, mainFolderId);
    }
  }, [mainFolderId, localUserId, viewedBy, customerId]);

  useEffect(() => {
    if (!mainFolderId || !localUserId || deviceTracking.length >= 2) return;

    const params = new URLSearchParams(window.location.search);
    const fromPanel = params.get("fromPanel");

    if (fromPanel === "true") return;

    const sessionKey = `tracked_device_${mainFolderId}_${localUserId}`;

    if (safeGetSessionItem(sessionKey)) return;

    const getDeviceType = () => {
      if (typeof navigator !== "undefined") {
        const ua = navigator.userAgent;
        if (/iPhone|iPad|iPod/i.test(ua)) {
          return "ios";
        }
      }

      return "android";
    };

    trackDevice({
      mainFolderId,
      userId: localUserId,
      deviceType: getDeviceType(),
    })
      .then(() => {
        safeSetSessionItem(sessionKey, "true");
      })
      .catch((err) => {
        console.error("Device tracking failed:", err);
      });
  }, [mainFolderId, localUserId]);

  useEffect(() => {
    const logClick = async () => {
      const sessionKey = `tracked_folder_${mainFolderId}`;
      const alreadyTracked = safeGetSessionItem(sessionKey);

      if (!alreadyTracked && mainFolderId) {
        try {
          await trackFolderClick(mainFolderId);
          safeSetSessionItem(sessionKey, "true");
        } catch (err) {
          console.log("Tracking failed", err);
        }
      }
    };

    logClick();
  }, [mainFolderId]);

  useEffect(() => {
    if (!localUserId || allThumbnails.length === 0) return;

    const initialLikes = {};

    allThumbnails.forEach((img) => {
      initialLikes[img._id] = img.likedBy?.some(
        (id) => String(id) === String(localUserId),
      );
    });

    setLikedImages(initialLikes);
  }, [allThumbnails, localUserId]);

  const handleSubFolderCreated = (newSubFolder) => {
    setSubFolders((prev) => [...prev, newSubFolder]);
  };
  const activateNewSubFolderEditMode = (folderId) => {
    setActiveSubFolderId(folderId);
    if (activeTab !== "my-photos") {
      setIsEditing(true);
    }
    setSelectedImages([]);
    setInitialSubfolderImages([]);
  };

  const openVideoPage = useCallback(
    (video) => {
      if (video.isTemp && video.uploading) return;

      safeSetSessionItem(
        `video_item_${video._id}`,
        JSON.stringify({
          _id: video._id,
          type: video.type,
          originalUrl: video.originalUrl,
          liked: !!likedImages[video._id],
          inclusionType: video.inclusionType || "",
          folderIds: video.folderIds || [],
          orderByName: video.orderByName || "",

          customerId,
          localPhoneNumber,
          resolvedFolderName,
          isPrivateFolder,
          subFolders,
        }),
      );

      safeSetSessionItem("video_subfolders", JSON.stringify(usableFolders));

      Router.push(`/video-viewer?id=${video._id}`);
    },
    [likedImages, usableFolders],
  );

  const handleImageClick = useCallback(
    (indexInVisibleList) => {
      const item = visibleThumbnails[indexInVisibleList];
      if (!item) return;

      // video => alag page
      if (item.type === "video") {
        openVideoPage(item);
        return;
      }

      // image => popup (sirf images ki list me sahi index nikalo)
      const idx = popupImages.findIndex(
        (img) => String(img._id) === String(item._id),
      );
      if (idx !== -1) setSelectedIndex(idx);
    },
    [visibleThumbnails, popupImages, openVideoPage],
  );

  const closePopup = useCallback(() => {
    setSelectedIndex(null);
  }, []);

  const handleSearchResults = (matches) => {
    if (!Array.isArray(matches)) return;
    const keys = matches.map((m) => m?.file);
    setMatchedKeys(keys);
    setIsSearching(true);
  };

  const hasChanges = useMemo(() => {
    if (!activeSubFolderId) return false;

    if (selectedImages.length !== initialSubfolderImages.length) return true;

    const setA = new Set(selectedImages);
    const setB = new Set(initialSubfolderImages);

    for (let id of setA) {
      if (!setB.has(id)) return true;
    }

    return false;
  }, [selectedImages, initialSubfolderImages, activeSubFolderId]);

  const handleSave = async () => {
    const toAdd = selectedImages.filter(
      (id) => !initialSubfolderImages.includes(id),
    );

    const toRemove = initialSubfolderImages.filter(
      (id) => !selectedImages.includes(id),
    );

    try {
      await assignToSubfolder({
        subFolderId: activeSubFolderId,
        addImageIds: toAdd,
        removeImageIds: toRemove,
      });

      setAllThumbnails((prev) =>
        prev.map((img) => {
          if (toAdd.includes(img._id)) {
            return {
              ...img,
              folderIds: [...(img.folderIds || []), activeSubFolderId],
            };
          }

          if (toRemove.includes(img._id)) {
            return {
              ...img,
              folderIds: (img.folderIds || []).filter(
                (id) => id !== activeSubFolderId,
              ),
            };
          }

          return img;
        }),
      );

      setInitialSubfolderImages(selectedImages);
      setIsEditing(false);
    } catch (error) {
      console.error(error);
    }
  };

  const formatPhoneNumber = (num) => {
    if (!num) return "N/A";

    const str = num.toString();
    if (str.length < 4) return "N/A";

    const last4 = str.slice(-4);
    return `91+ XXXXXX${last4}`;
  };

  useEffect(() => {
    if (selectedIndex !== null && popupImages[selectedIndex]) {
      setRawPhoneNumber(popupImages[selectedIndex]?.orderByName);
      setNumber(formatPhoneNumber(popupImages[selectedIndex]?.orderByName));
    }
  }, [selectedIndex, popupImages]);

  function getBlockType(index) {
    const pos = index % 6;

    if (pos === 0 || pos === 1 || pos === 2) return "small";
    if (pos === 3) return "big";
    if (pos === 4) return "small-right-top";
    if (pos === 5) return "small-right-bottom";
  }

  const mapUploadResponseToThumb = useCallback(
    (doc) => {
      if (!doc) return null;

      const id = String(doc._id || doc.imageId || doc.id || "");
      const type =
        doc.type ||
        (doc.videoUrl || doc.videoClipUrl || doc.clipUrl ? "video" : "image");

      const originalUrl = doc.originalUrl || doc.imageUrl || doc.videoUrl || "";
      const thumbnailImageUrl =
        doc.thumbnailImageUrl || doc.thumbnailUrl || doc.postWebpUrl || null;
      const videoClipUrl = doc.videoClipUrl || doc.clipUrl || null;

      if (!id || !originalUrl) return null;

      return {
        _id: id,
        type,
        originalUrl,
        thumbnailImageUrl,
        videoClipUrl,
        isTemp: false,
        uploading: false,
        uploaded: true,
        orderByName: localPhoneNumber,
      };
    },
    [localPhoneNumber],
  );

  const upsertPendingUploadsIntoUI = useCallback(async () => {
    if (!resolvedFolderName || !customerId) return;

    const pending = await weblinkUploadsDb.getAllFromIndex(
      "galleryKey",
      galleryKey,
    );
    if (!pending?.length) return;

    const tempItems = await Promise.all(
      pending.map(async (p) => {
        const preview = await getPreviewFromOPFS({
          rootDir: WEBLINK_OPFS_ROOT_DIR,
          key: p.opfsKey,
          fileName: p.fileName,
        });

        return {
          _id: p.id,
          type: p.isVideo ? "video" : "image",
          originalUrl: preview,
          thumbnailImageUrl: p.isVideo ? null : preview,
          videoClipUrl: p.isVideo ? preview : null,
          isTemp: true,
          uploading: p.status === "uploading" || p.status === "queued",
          uploaded: false,
          orderByName: localPhoneNumber,
          progress: p.progress || 0,
        };
      }),
    );

    setAllThumbnails((prev) => {
      const existing = new Set(prev.map((t) => String(t._id)));
      const toAdd = tempItems.filter(
        (t) => t._id && !existing.has(String(t._id)),
      );
      return toAdd.length ? [...toAdd, ...prev] : prev;
    });
  }, [customerId, resolvedFolderName, galleryKey, localPhoneNumber]);

  const processWeblinkUploadQueue = useCallback(async () => {
    if (!resolvedFolderName || !customerId) return;
    if (uploadingRef.current) return;

    uploadingRef.current = true;
    try {
      let pending = await weblinkUploadsDb.getAllFromIndex(
        "galleryKey",
        galleryKey,
      );

      for (const item of pending) {
        if (item.status === "uploading") {
          await weblinkUploadsDb.update(item.id, { status: "queued" });
        }
      }

      pending = await weblinkUploadsDb.getAllFromIndex(
        "galleryKey",
        galleryKey,
      );

      const uploadItems = pending.filter(item => item.status !== "done");

      for (let i = 0; i < uploadItems.length; i++) {
        const item = uploadItems[i];
        const isLastFile = i === uploadItems.length - 1;

        try {
          await weblinkUploadsDb.update(item.id, { status: "uploading" });
          setAllThumbnails((prev) =>
            prev.map((t) =>
              String(t._id) === String(item.id)
                ? { ...t, uploading: true, progress: 0 }
                : t,
            ),
          );

          const file = await getFileFromOPFS({
            rootDir: WEBLINK_OPFS_ROOT_DIR,
            key: item.opfsKey,
            mimeType: item.mimeType,
            fileName: item.fileName,
          });

          const formData = new FormData();
          formData.append("files", file);
          formData.append("folderName", resolvedFolderName);
          formData.append("customerId", localUserId || customerId);
          formData.append("phoneNo", localPhoneNumber || "");
          formData.append("isWeblink", "true");
          formData.append("fileId", item.id);
          formData.append("isLastFile", String(isLastFile));

          const res = await axiosApi.post(
            `${MEDIA_WORKER_URL}/upload`,
            formData,
            {
              onUploadProgress: (p) => {
                const percent = p.total
                  ? Math.round((p.loaded * 100) / p.total)
                  : 0;
                setAllThumbnails((prev) =>
                  prev.map((t) =>
                    String(t._id) === String(item.id)
                      ? { ...t, progress: percent }
                      : t,
                  ),
                );
                weblinkUploadsDb.update(item.id, { progress: percent });
              },
            },
          );

          const uploadedDoc = Array.isArray(res?.data?.files)
            ? res.data.files[0]
            : res?.data?.files?.[0] || res?.data?.files;

          const mapped = mapUploadResponseToThumb(uploadedDoc);
          if (!mapped) throw new Error("Unexpected upload response");

          setAllThumbnails((prev) =>
            prev.map((t) => {
              if (String(t._id) !== String(item.id)) return t;
              return { ...mapped, folderIds: t.folderIds || [] };
            }),
          );

          await weblinkUploadsDb.remove(item.id);
          await deleteFromOPFS({
            rootDir: WEBLINK_OPFS_ROOT_DIR,
            key: item.opfsKey,
          });
        } catch (err) {
          const newRetry = (item.retryCount || 0) + 1;
          const status = newRetry > 5 ? "failed" : "queued";

          await weblinkUploadsDb.update(item.id, {
            status,
            retryCount: newRetry,
            progress: 0,
          });

          setAllThumbnails((prev) =>
            prev.map((t) =>
              String(t._id) === String(item.id)
                ? { ...t, uploading: false, progress: 0 }
                : t,
            ),
          );
        }
      }
    } finally {
      uploadingRef.current = false;
    }
  }, [
    customerId,
    resolvedFolderName,
    galleryKey,
    localPhoneNumber,
    localUserId,
    mapUploadResponseToThumb,
  ]);
  useEffect(() => {
    if (!resolvedFolderName || !customerId) return;
    upsertPendingUploadsIntoUI().finally(() => processWeblinkUploadQueue());
  }, [
    customerId,
    resolvedFolderName,
    galleryKey,
    upsertPendingUploadsIntoUI,
    processWeblinkUploadQueue,
  ]);

  if (error) {
    return (
      <div className="thumbnail-gallery-status text-red-500" role="alert">
        Error: {error}
      </div>
    );
  }
  if (allThumbnails.length === 0 && !loading) {
    return (
      <div className="thumbnail-gallery-status">
        No photos found in this gallery.
      </div>
    );
  }
  if (!authChecked) {
    return null;
  }

  const currentUrl = `https://horaservices.com`;

  const handleSubFolderSelect = (id) => {
    setCurrentPage(1);
    setActiveSubFolderId(id);
    setSelectedImages([]);

    setIsSearching(false);

    if (activeTab !== "my-photos") {
      setIsEditing(false);
      setActiveTab(id ?? "all");
    }
  };

  const handleLikeToggle = async (imageId) => {
    const userId = localUserId;

    const isCurrentlyLiked = likedImages[imageId];

    setLikedImages((prev) => ({
      ...prev,
      [imageId]: !isCurrentlyLiked,
    }));

    setAllThumbnails((prev) =>
      prev.map((img) => {
        if (img._id === imageId) {
          let updatedLikedBy = [...(img.likedBy || [])];

          if (isCurrentlyLiked) {
            updatedLikedBy = updatedLikedBy.filter(
              (id) => String(id) !== String(userId),
            );
          } else {
            updatedLikedBy = [...updatedLikedBy, userId];
          }

          return {
            ...img,
            likedBy: updatedLikedBy,
          };
        }
        return img;
      }),
    );

    try {
      await fetchWithError(`${BASE_URL}${CAPSULE_LIKE_TOGGLE}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          imageIds: [imageId],
          userId,
        }),
      });
    } catch (error) {
      console.error(error);

      setLikedImages((prev) => ({
        ...prev,
        [imageId]: isCurrentlyLiked,
      }));

      setAllThumbnails((prev) =>
        prev.map((img) => {
          if (img._id === imageId) {
            let updatedLikedBy = [...(img.likedBy || [])];

            if (!isCurrentlyLiked) {
              updatedLikedBy = updatedLikedBy.filter(
                (id) => String(id) !== String(userId),
              );
            } else {
              updatedLikedBy = [...updatedLikedBy, userId];
            }

            return {
              ...img,
              likedBy: updatedLikedBy,
            };
          }
          return img;
        }),
      );
    }
  };

  const pageOffset = isMobileOrTablet ? (currentPage - 1) * ITEMS_PER_PAGE : 0;

  const thumbnailsToRender = isIosTestingLink ? visibleThumbnails : isMobileOrTablet
    ? currentThumbnailsOnPage
    : visibleThumbnails;

  const first18Images = thumbnailsToRender.slice(0, 18);
  const remainingImages = thumbnailsToRender.slice(18);

  const chunkArray = (array, size) => {
    const chunks = [];

    for (let i = 0; i < array.length; i += size) {
      chunks.push(array.slice(i, i + size));
    }

    return chunks;
  };

  const imageChunks = chunkArray(first18Images, 6);

  const handleCreateFolderBannerClick = () => {
    setShowCreateFolderPopup(true);
    setIsActualMyPhotos(false);
    setIsRefreshShow(false);
  };

  const assignImageToLockerExclusive = async (
    imageId,
    lockerId,
    previousFolderIds = [],
  ) => {
    const newFolderIds = [lockerId];
    const toAdd = newFolderIds.filter((id) => !previousFolderIds.includes(id));
    const toRemove = previousFolderIds.filter(
      (id) => !newFolderIds.includes(id),
    );

    await fetchWithError(`${BASE_URL}/api/internal/assign-to-subfolder`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        subFolderId: newFolderIds,
        addImageIds: toAdd.length ? [imageId] : [],
        removeImageIds: toRemove.length ? [imageId] : [],
      }),
    });

    setAllThumbnails((prev) =>
      prev.map((img) =>
        img._id === imageId ? { ...img, folderIds: newFolderIds } : img,
      ),
    );
  };

  const ensurePrivateLocker = async () => {
    if (privateLocker) return privateLocker;

    const fd = new FormData();
    fd.append("folderName", resolvedFolderName);
    fd.append("subFolderName", "My Locker");
    fd.append("type", "others");
    fd.append("userId", localUserId);
    fd.append("customerId", customerId);
    fd.append("phoneNo", localPhoneNumber);
    fd.append("isLocker", "true");

    const data = await createSubfolder(fd);
    const created = data.subFolder;
    handleSubFolderCreated(created);
    return created;
  };

  const handleAddToLocker = async (imgData) => {
    if (!imgData?._id || !localUserId || isAddingToLocker) return;

    const previousFolderIds = imgData.folderIds || [];
    const existingLockerId = privateLocker?._id;

    if (
      existingLockerId &&
      previousFolderIds.length === 1 &&
      previousFolderIds[0] === existingLockerId
    ) {
      return;
    }

    const lockerAlreadyExists = !!privateLocker;

    setIsAddingToLocker(true);

    try {
      const locker = await ensurePrivateLocker();

      await assignImageToLockerExclusive(
        imgData._id,
        locker._id,
        previousFolderIds,
      );

      // FIRST TIME locker create hua
      if (!lockerAlreadyExists) {
        setSelectedIndex(null);
        setShowActionMenu(false);
        return;
      }

      // Locker pehle se tha
      const isLastImage = selectedIndex >= popupImages.length - 1;

      if (popupImages.length <= 1) {
        setSelectedIndex(null);
      } else if (isLastImage) {
        setSelectedIndex(selectedIndex - 1);
      } else {
        setSelectedIndex(selectedIndex);
      }

      setShowActionMenu(false);
    } catch (err) {
      console.error("Add to locker failed:", err);
      alert("Failed to add image to locker");
    } finally {
      setIsAddingToLocker(false);
    }
  };

  const handleDownloadImage = async (currentImage) => {
    try {
      trackActivity(currentImage?._id, "download");
      setShowActionMenu(false);
      await downloadFile(currentImage?.originalUrl);
      showSnackbar("Image downloaded successfully");
    } catch (err) {
      showSnackbar("Download failed");
    }
  };

  const lockerBanner = (
    <div className="locker-banner" key="locker-banner">
      <div className="">
        <Image
          src={lockerBannerimage.src} // apni new image
          alt="LockerBanner"
          width={150}
          height={58}
          className="banner-side-image"
        />
      </div>
    </div>
  );

  const banners = [
    <div className="custom-banner" key="banner-2">
      <div className="banner-left">
        <Image
          src={GuestBanner.src}
          alt="GuestBanner"
          width={150}
          height={58}
          className="banner-side-image"
        />
      </div>

      <div className="banner-right">
        <button
          onClick={() => handleShareicon(mainFolderId, shortCode)}
          className="banner-btn"
        >
          <span>
            <Image src={share} alt="share" height={10} width={11} />
          </span>
          <span>Share Event</span>
        </button>
      </div>
    </div>,

    <div className="custom-banner" key="banner-1">
      <div className="banner-left">
        <Image
          src={FaceRecognitionBanner.src}
          alt="FaceRecognitionBanner"
          width={150}
          height={58}
          className="banner-side-image"
        />
      </div>

      <div className="banner-right">
        <button
          onClick={() => {
            setIsActualMyPhotos(true);
            setShowCameraPopup(true);
            setIsRefreshShow(false);
          }}
          className="banner-btn"
        >
          <span>
            <Image src={MyPhotos2} alt="share" height={13} width={13} />
          </span>
          <span>My Photos</span>
        </button>
      </div>
    </div>,

    <div className="custom-banner" key="banner-3">
      <div className="banner-left">
        <Image
          src={FolderBanner.src}
          alt="FolderBanner"
          width={120}
          height={58}
          className="banner-side-image"
        />
      </div>

      <div className="banner-right">
        <button onClick={handleCreateFolderBannerClick} className="banner-btn">
          Create Folder
        </button>
      </div>
    </div>,
  ];

  if (!mounted || !authChecked) {
    return (
      <div className="thumbnail-gallery">
        <HeaderCardsFlashLoader />
      </div>
    );
  }

  return (
    <div className="thumbnail-gallery">
      <div className="">
        <div>
          {(loading || isBannerLoading) && <HeaderCardsFlashLoader />}

          <div
            style={{ display: loading || isBannerLoading ? "none" : "block" }}
          >
            <div>
              {/* <Image
                ref={bannerRef}
                src={bannerBg} 
                alt="banner"
                className="top-banner-image"
                width={800}
                height={200}
                onLoad={handleImageLoad}
                onLoadingComplete={handleImageLoad}
                onError={handleImageLoad}
                priority
              /> */}

              <div
                className="banner-wrapper"
                style={{
                  position: "relative",
                  width: "100%",
                  overflow: "hidden",
                }}
              >
                <Image
                  ref={bannerRef}
                  src={bannerBg}
                  alt="banner"
                  className="top-banner-image"
                  width={800}
                  height={200}
                  onLoad={handleImageLoad}
                  onLoadingComplete={handleImageLoad}
                  onError={handleImageLoad}
                  priority
                  style={{
                    width: "100%",
                    height: "auto",
                    display: "block",
                  }}
                />

                {/* Clickable Edit Button */}
                <button
                  type="button"
                  // onClick={handleEditClick}
                  aria-label="Edit banner"
                  style={{
                    position: "absolute",
                    top: "7%",
                    left: "2%",
                    width: "36px",
                    height: "36px",
                    borderRadius: "10px",
                    backgroundColor: "#ffffff",
                    border: "2px solid #7d3c7d",
                    color: "#7d3c7d",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: 0,
                    zIndex: 4,
                    cursor: "pointer",
                    boxShadow: "0 2px 6px rgba(0, 0, 0, 0.08)",
                  }}
                >
                  {/* Inline SVG pencil icon */}
                  <svg
                    width="17"
                    height="17"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M12 20h9" />
                    <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                  </svg>
                </button>

                {/* Dynamic Photo inside Circle */}
                {selectForBanner && (
                  <img
                    src={selectForBanner}
                    alt="Event subject"
                    style={{
                      position: "absolute",
                      top: "26%",
                      left: "8.2%",
                      width: "31.5%",
                      aspectRatio: "1 / 1",
                      borderRadius: "50%",
                      objectFit: "cover",
                      objectPosition: "center top",
                      zIndex: 2,
                    }}
                  />
                )}

                {/* Dynamic Event Name */}
                <div
                  style={{
                    position: "absolute",
                    top: "16%",
                    left: "44%",
                    width: "52%",
                    textAlign: "center",
                    color: "#97538C",
                    fontWeight: 800,
                    fontSize: "clamp(19px, 2.5vw, 30px)",
                    lineHeight: 1.15,
                    zIndex: 3,
                    pointerEvents: "none",
                  }}
                >
                  {/* {eventName} */}
                  Krishan 1st Birthday Party
                </div>

                {/* Dynamic Date over Purple Brush */}
                <div
                  style={{
                    position: "absolute",
                    top: "42.5%",
                    left: "48%",
                    width: "44%",
                    textAlign: "center",
                    color: "#ffffff",
                    fontWeight: 700,
                    fontSize: "clamp(10px, 1.45vw, 18px)",
                    letterSpacing: "0.06em",
                    textTransform: "uppercase",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    zIndex: 3,
                    pointerEvents: "none",
                  }}
                >
                  {eventDate
                    ? new Date(eventDate).toLocaleDateString("en-GB", {
                      day: "2-digit",
                      month: "long",
                      year: "numeric",
                    })
                    : ""}
                </div>
              </div>


              <div
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  justifyContent: "space-between",
                  gap: "8px",
                  width: "100%",
                  padding: "10px 4px",
                  overflowX: "auto",
                }}
              >
                {/* 1. Create Album */}
                <div
                  // onClick={handleCreateAlbum}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: "6px",
                    cursor: "pointer",
                    flex: "1 1 0",
                    minWidth: "60px",
                  }}
                >
                  <div
                    style={{
                      position: "relative",
                      width: "58px",
                      height: "58px",
                      borderRadius: "16px",
                      backgroundColor: "#f4ecf3",
                      border: "1.5px solid #cfa9cb",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Image
                      src={folder2}
                      alt="banner"
                      className="top-banner-image"
                      width={800}
                      height={200}
                      priority
                    />
                  </div>
                  <span
                    style={{
                      fontSize: "11.5px",
                      fontWeight: 500,
                      color: "#4a4a4a",
                      whiteSpace: "nowrap",
                      textAlign: "center",
                    }}
                  >
                    Create Album
                  </span>
                </div>

                {/* 2. Add Photos */}
                <div
                  // onClick={handleAddPhotos}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: "6px",
                    cursor: "pointer",
                    flex: "1 1 0",
                    minWidth: "60px",
                  }}
                >
                  <div
                    style={{
                      position: "relative",
                      width: "58px",
                      height: "58px",
                      borderRadius: "16px",
                      backgroundColor: "#f4ecf3",
                      border: "1.5px solid #cfa9cb",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Image
                      src={gallery}
                      alt="banner"
                      className="top-banner-image"
                      width={800}
                      height={200}
                      priority
                    />
                  </div>
                  <span
                    style={{
                      fontSize: "11.5px",
                      fontWeight: 500,
                      color: "#4a4a4a",
                      whiteSpace: "nowrap",
                      textAlign: "center",
                    }}
                  >
                    Add Photos
                  </span>
                </div>

                {/* 3. Guest Joined */}
                <div
                  // onClick={handleGuestJoined}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: "6px",
                    cursor: "pointer",
                    flex: "1 1 0",
                    minWidth: "60px",
                  }}
                >
                  <div
                    style={{
                      position: "relative",
                      width: "58px",
                      height: "58px",
                      borderRadius: "16px",
                      backgroundColor: "#f4ecf3",
                      border: "1.5px solid #cfa9cb",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Image
                      src={users}
                      alt="banner"
                      className="top-banner-image"
                      width={800}
                      height={200}
                      priority
                    />
                    <span
                      style={{
                        position: "absolute",
                        top: "-7px",
                        right: "-8px",
                        backgroundColor: "#8e4485",
                        color: "#ffffff",
                        fontSize: "11px",
                        fontWeight: 600,
                        lineHeight: 1,
                        padding: "4px 7px",
                        borderRadius: "999px",
                        minWidth: "24px",
                        textAlign: "center",
                      }}
                    >
                      { 122}
                    </span>
                  </div>
                  <span
                    style={{
                      fontSize: "11.5px",
                      fontWeight: 500,
                      color: "#4a4a4a",
                      whiteSpace: "nowrap",
                      textAlign: "center",
                    }}
                  >
                    Guest Joined
                  </span>
                </div>

                {/* Vertical Divider */}
                <div
                  style={{
                    width: "1.5px",
                    height: "46px",
                    backgroundColor: "#e2d6e1",
                    alignSelf: "center",
                    marginBottom: "18px",
                    flexShrink: 0,
                  }}
                />

                {/* 4. Share Capsule */}
                <div
                  // onClick={handleShareCapsule}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: "6px",
                    cursor: "pointer",
                    flex: "1 1 0",
                    minWidth: "60px",
                  }}
                >
                  <div
                    style={{
                      position: "relative",
                      width: "58px",
                      height: "58px",
                      borderRadius: "16px",
                      backgroundColor: "#f7fcf8",
                      border: "1.5px solid #8bd48e",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="#1b7a3d">
                      <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
                    </svg>
                  </div>
                  <span
                    style={{
                      fontSize: "11.5px",
                      fontWeight: 500,
                      color: "#4a4a4a",
                      whiteSpace: "nowrap",
                      textAlign: "center",
                    }}
                  >
                    Share Capsule
                  </span>
                </div>

                {/* 5. QR Code */}
                <div
                  // onClick={handleQrCode}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: "6px",
                    cursor: "pointer",
                    flex: "1 1 0",
                    minWidth: "60px",
                  }}
                >
                  <div
                    style={{
                      position: "relative",
                      width: "58px",
                      height: "58px",
                      borderRadius: "16px",
                      backgroundColor: "#f7fcf8",
                      border: "1.5px solid #8bd48e",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="#1b7a3d">
                      <path d="M3 11h8V3H3v8zm2-6h4v4H5V5zm8-2v8h8V3h-8zm6 6h-4V5h4v4zM3 21h8v-8H3v8zm2-6h4v4H5v-4zm13-2h-2v3h-3v2h3v3h2v-3h3v-2h-3v-3z" />
                    </svg>
                  </div>
                  <span
                    style={{
                      fontSize: "11.5px",
                      fontWeight: 500,
                      color: "#4a4a4a",
                      whiteSpace: "nowrap",
                      textAlign: "center",
                    }}
                  >
                    QR Code
                  </span>
                </div>
              </div>

              <div className="thumbnail-gallery-content">
                <HeaderCards
                  folderName={resolvedFolderName}
                  customerId={customerId}
                  setIsSearching={setIsSearching}
                  onSearchResults={handleSearchResults}
                  subFolders={subFolders}
                  onSelectSubFolder={handleSubFolderSelect}
                  onSubFolderCreated={handleSubFolderCreated}
                  onNewFolderActivate={activateNewSubFolderEditMode}
                  showCreateFolderPopup={showCreateFolderPopup}
                  setShowCreateFolderPopup={setShowCreateFolderPopup}
                  pendingAssignImageId={pendingAssignImageId}
                  setPendingAssignImageId={setPendingAssignImageId}
                  setAllThumbnails={setAllThumbnails}
                  activeTab={activeTab}
                  setActiveTab={setActiveTab}
                  isSearching={isSearching}
                  setIsActualMyPhotos={setIsActualMyPhotos}
                  setIsStremSearching={setIsStremSearching}
                  mainFolderId={mainFolderId}
                  setSubFolders={setSubFolders}
                  setIsRefreshShow={setIsRefreshShow}
                  isEditingDP={isEditingDP}
                  setIsEditingDP={setIsEditingDP}
                  showCameraPopup={showCameraPopup}
                  setShowCameraPopup={setShowCameraPopup}
                  capturedImage={capturedImage}
                  setCapturedImage={setCapturedImage}
                  matchedKeys={matchedKeys}
                  setIsPrivateFolder={setIsPrivateFolder}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="thumbnail-gallery-content">
          <div>
            <div></div>
            {(!loading || !isBannerLoading) && (
              <div ref={buttonsRef} className="buttons-container">
                <button
                  className="add-photo-btn"
                  disabled={isEditing && !hasChanges}
                  style={{
                    opacity: isEditing && !hasChanges ? 0.6 : 1,
                    cursor:
                      isEditing && !hasChanges ? "not-allowed" : "pointer",
                  }}
                  onClick={() => {
                    if (activeTab === "all") {
                      addMoreImagesRef.current?.click();
                    } else {
                      if (isEditing) {
                        if (hasChanges) handleSave();
                      } else {
                        setSelectedImages(initialSubfolderImages);
                        setIsEditing(true);
                      }
                    }
                  }}
                >
                  {isEditing ? (
                    <>
                      <span>Save Photos</span>
                    </>
                  ) : (
                    <>
                      <span className="add-photo-icon">+</span>
                      <span>Add Photos</span>
                    </>
                  )}
                </button>
                <button
                  className="share-capsule-btn"
                  onClick={() => handleShareicon(mainFolderId, shortCode)}
                >
                  <span className="">
                    {typeof handleShareicon === "function" && (
                      <Image src={share} alt="share" height={13} width={14} />
                    )}
                  </span>
                  <span>Share Event Capsule</span>
                </button>
                <button
                  onClick={() => setShowGuestModal(true)}
                  className="guest-btn"
                >
                  <span className="">
                    <Image src={guest} alt="guest" height={13} width={17} />
                  </span>
                  <span className="guest-text">
                    {" "}
                    <span className="guest-count">{viewedBy.length}</span>{" "}
                    <span>Guests Joined</span>
                  </span>
                </button>
              </div>
            )}

            {isRefreshShow && (
              <div className="buttons-container">
                <button
                  className="refresh-image-btn"
                  onClick={(e) => {
                    e.stopPropagation();

                    setIsEditingDP(true);
                    setIsActualMyPhotos(true);
                    setIsSearching(false);
                    handleSearchResults([]);
                    setCapturedImage(null);
                    setShowCameraPopup(true);
                    setIsRefreshShow(true);
                  }}
                >
                  <span className="refresh-icon">
                    {typeof handleShareicon === "function" && (
                      <Image
                        src={refreshIcon}
                        alt="share"
                        height={12}
                        width={14}
                      />
                    )}
                  </span>
                  <span>Refresh</span>
                </button>
              </div>
            )}
          </div>

          {/* Hidden file input */}
          <input
            type="file"
            id="addMoreImagesInput"
            ref={addMoreImagesRef}
            multiple
            accept="image/*,video/*"
            style={{ display: "none" }}
            onChange={async (e) => {
              const files = Array.from(e.target.files || []);
              if (!files.length) return;

              if (!resolvedFolderName || !customerId) {
                alert("Missing resolvedFolderName/customerId");
                return;
              }

              const now = Date.now();
              const optimistic = [];

              for (const file of files) {
                const id = crypto.randomUUID();
                const isVideo = file.type.startsWith("video/");
                const localPreview = URL.createObjectURL(file);

                const saved = await saveFileToOPFS({
                  rootDir: WEBLINK_OPFS_ROOT_DIR,
                  prefix: galleryKey,
                  id,
                  file,
                });

                if (!saved.ok || !saved.key) {
                  URL.revokeObjectURL(localPreview);
                  continue;
                }

                await weblinkUploadsDb.add({
                  id,
                  galleryKey,
                  resolvedFolderName,
                  customerId,
                  phoneNo: localPhoneNumber || "",
                  fileName: file.name,
                  mimeType: file.type,
                  isVideo,
                  status: "queued",
                  progress: 0,
                  retryCount: 0,
                  createdAt: now,
                  opfsKey: saved.key,
                });

                optimistic.push({
                  _id: id,
                  type: isVideo ? "video" : "image",
                  originalUrl: localPreview,
                  thumbnailImageUrl: isVideo ? null : localPreview,
                  videoClipUrl: isVideo ? localPreview : null,
                  isTemp: true,
                  uploading: true,
                  uploaded: false,
                  orderByName: localPhoneNumber,
                  progress: 0,
                });
              }

              if (optimistic.length) {
                setAllThumbnails((prev) => [...optimistic, ...prev]);
                processWeblinkUploadQueue();
              }

              e.target.value = "";
            }}
          />

          <div>
            {/* ================= LOADING SKELETON ================= */}
            {loading && (
              <div className="gallery-image-grid">
                {[...Array(6)].map((_, index) => {
                  const type = getBlockType(index);
                  return (
                    <div key={index} className={`grid-item ${type}`}>
                      <div className="event-masonry-item">
                        <div className="event-lazy-image-spinner-container placeholder-glow">
                          <div className="placeholder w-100 h-100"></div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* ================= SEARCHING STATE ================= */}
            {!loading &&
              !isBannerLoading &&
              isStreamSearching &&
              isSearching &&
              isActualMyPhotos &&
              matchedKeys.length === 0 && (
                <>
                  <div className="thumbnail-gallery-status">
                    Searching Photos....{" "}
                  </div>
                  <div className="gallery-image-grid">
                    {[...Array(24)].map((_, index) => {
                      const type = getBlockType(index);
                      return (
                        <div key={index} className={`grid-item ${type}`}>
                          <div className="event-masonry-item">
                            <div className="event-lazy-image-spinner-container placeholder-glow">
                              <div className="placeholder w-100 h-100"></div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}

            {/* ================= NO SEARCH RESULT ================= */}
            {visibleThumbnails.length === 0 &&
              activeSubFolderId &&
              !isStreamSearching &&
              !isSearching && (
                <div className="weblink-emptyFolder-container">
                  <Image src={emptyFolder} alt="no images select" />
                  <p className="label">No Photos Yet!</p>
                  <p className="sub-label" style={{ color: "#8F939C" }}>
                    Start adding photos to build your album
                  </p>
                </div>
              )}

            {/* ================= MAIN IMAGE GRID ================= */}
            <div style={{ minHeight: "500px" }}>
              {isPrivateFolder && lockerBanner}
              {imageChunks.map((chunk, index) => (
                <React.Fragment key={index}>
                  <ImageGrid
                    data={chunk}
                    loading={loading}
                    isEventWall={false}
                    handleSelectImage={handleSelectImage}
                    handleImageClick={(indexOnPage) =>
                      handleImageClick(pageOffset + index * 6 + indexOnPage)
                    }
                    isEditing={isEditing}
                    isSearchMode={isSearchMode}
                    activeSubFolderId={activeSubFolderId}
                    isActualMyPhotos={isActualMyPhotos}
                    selectedImages={selectedImages}
                    setSelectedImages={setSelectedImages}
                  />
                  {!isPrivateFolder &&
                    (!isMobileOrTablet || currentPage === 1) &&
                    banners[index]}
                </React.Fragment>
              ))}

              {remainingImages.length > 0 && (
                <ImageGrid
                  data={remainingImages}
                  loading={loading}
                  isEventWall={false}
                  handleSelectImage={handleSelectImage}
                  handleImageClick={(indexOnPage) =>
                    handleImageClick(pageOffset + 18 + indexOnPage)
                  }
                  isEditing={isEditing}
                  isSearchMode={isSearchMode}
                  activeSubFolderId={activeSubFolderId}
                  isActualMyPhotos={isActualMyPhotos}
                  selectedImages={selectedImages}
                  setSelectedImages={setSelectedImages}
                />
              )}
            </div>
          </div>
        </div>

        <div>
          <div>
            {showInternalTitle && <div></div>}

            {/* Conditional Pagination Rendering */}
            {(!isIosTestingLink) && isMobileOrTablet && totalPages > 1 && (
              <div>
                <PaginationControls
                  currentPage={currentPage}
                  totalPages={totalPages}
                  onPageChange={handlePageChange}
                  inline={true}
                />
              </div>
            )}
          </div>
        </div>
      </div>

      <AddToFolderPopup
        isOpen={showAddToFolderPopup}
        onClose={() => setShowAddToFolderPopup(false)}
        folders={usableFolders}
        folderSelection={folderSelection}
        setFolderSelection={setFolderSelection}
        initialSelection={initialPopupFolders}
        onSubmit={handleAddToFolderSubmit}
        onCreateFolder={handleAddToFolderSubmit}
        style={{ zIndex: 9999 }}
      />

      {isIosTestingLink ? (
        <VenueImagePopup
          images={popupImages}
          selectedIndex={selectedIndex}
          setSelectedIndex={setSelectedIndex}
          onClose={closePopup}

          renderActions={(currentImage, index) => (
            <div style={{ position: "relative" }} ref={actionMenuRef}>

              <button
                type="button"
                className="capsule-img-pop-more-btn"
                aria-label="More options"
                onClick={() => setShowActionMenu((prev) => !prev)}
              >
                <span />
                <span />
                <span />
              </button>

              {showActionMenu && (
                <div className="capsule-img-pop-menu">
                  <div className="capsule-img-pop-menu-item capsule-img-pop-shared-by">
                    <span className="text">Shared by -:{" "}</span>
                    <span className="number">{number || "Unknown User"}</span>
                  </div>

                  {/* {currentImage?.inclusionType && ( */}
                  <div className="capsule-inclusionType">
                    <Image
                      src={camera}
                      alt="camera"
                      width={16.27}
                      height={12.61}
                    />
                    <span className="number">Color Corrected Photos{currentImage.inclusionType}</span>
                  </div>
                  {/* )} */}


                  <div className="capsule-img-pop-menu-inner">
                    <div
                      onClick={() => {
                        if (!currentImage) return;
                        setFolderSelection(currentImage.folderIds || []);
                        setInitialPopupFolders(currentImage.folderIds || []);
                        setShowAddToFolderPopup(true);
                        setShowActionMenu(false);
                      }}
                      className="capsule-img-pop-menu-item capsule-img-pop-menu-row capsule-img-pop-share-item"
                    >
                      <Image
                        src={folder}
                        alt="Share"
                        width={18.27}
                        height={14.61}
                      />
                      <span>Add To Folder</span>
                    </div>
                    {String(rawPhoneNumber) === String(localPhoneNumber) && (
                      <div
                        onClick={() => {
                          if (!privateLocker) {
                            setPendingLockerImage(currentImage);
                            setShowLockerPopup(true);
                            return;
                          }

                          handleAddToLocker(currentImage);
                        }}
                        className="capsule-img-pop-menu-item capsule-img-pop-menu-row capsule-img-pop-share-item"
                      >
                        <Image
                          src={Lock2.src}
                          alt="Share"
                          width={14}
                          height={18}
                        />
                        <span>Add To Locker</span>
                      </div>
                    )}
                    {String(rawPhoneNumber) === String(localPhoneNumber) && (
                      <div
                        onClick={async () => {
                          const currentImage = popupImages[selectedIndex];
                          if (!currentImage?._id) return;

                          if (
                            !window.confirm(
                              "Are you sure you want to delete this image?",
                            )
                          )
                            return;

                          try {
                            const res = await fetchWithError(
                              `${MEDIA_WORKER_URL}/delete-image/${currentImage._id}`,
                              {
                                method: "DELETE",
                              },
                            );

                            if (!res.ok) {
                              const err = await res.text();
                              throw new Error(err);
                            }

                            const remaining = popupImages.length - 1;

                            setAllThumbnails((prev) =>
                              prev.filter(
                                (img) => img._id !== currentImage._id,
                              ),
                            );

                            if (remaining <= 0) {
                              setSelectedIndex(null);
                            } else if (selectedIndex >= remaining) {
                              setSelectedIndex(remaining - 1);
                            }

                            setShowActionMenu(false);
                          } catch (err) {
                            console.error("Delete failed:", err);
                            alert("Failed to delete image");
                          }
                        }}
                        className="capsule-img-pop-menu-item capsule-img-pop-menu-row capsule-img-pop-share-item"
                      >
                        {/* OLD: <Image src={shareVector} width={13} height={14} /> */}
                        <Image
                          src={deleteVector2}
                          alt="Share"
                          width={14}
                          height={17}
                        />
                        <span>Delete</span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          renderFooter={(currentImage, index) => {
            const imageId = currentImage?._id;
            const isLiked = likedImages[imageId];
            return (
              <div className="capsule-img-pop-footer-actions">
                <button
                  type="button"
                  className="venue-img-pop-action-btn"
                  onClick={() => handleLikeToggle(imageId)}
                >
                  <span className="venue-img-pop-action-circle">
                    <Image
                      src={isLiked ? like : unLike2}
                      alt="Share"
                      width={15}
                      height={18}
                    />
                  </span>
                  <span style={{ fontSize: "13px", fontWeight: "300" }}>Like</span>
                </button>


                <button
                  type="button"
                  className="venue-img-pop-action-btn"
                  onClick={() => {
                    if (!currentImage) return;
                    handleImageShare(
                      currentImage?.originalUrl,
                      currentImage?._id,
                    );
                  }}
                >
                  <span className="venue-img-pop-action-circle">
                    <Image
                      src={VenueShareImgPopup}
                      alt="Share"
                      width={13}
                      height={16}
                    />
                  </span>
                  <span style={{ fontSize: "13px", fontWeight: "300" }}>Share</span>
                </button>

                <button
                  type="button"
                  className="venue-img-pop-action-btn"


                  onClick={() => {
                    if (!currentImage) return;
                    handleDownloadImage(currentImage);
                  }}
                >
                  <span className="venue-img-pop-action-circle">
                    <Image
                      src={save}
                      alt="Share"
                      width={18}
                      height={16}
                    />
                  </span>
                  <span style={{ fontSize: "13px", fontWeight: "300" }}>Save</span>
                </button>
              </div>
            );
          }}
        />
      ) : (

      <CommonImagePopup
        images={popupImages}
        selectedIndex={selectedIndex}
        setSelectedIndex={setSelectedIndex}
        onClose={closePopup}
        renderActions={(currentImage, index) => (
          <div>
            <div style={{ position: "relative" }}>
              <Image
                src={multiGroup}
                alt="More"
                width={25}
                height={25}
                onClick={() => setShowActionMenu((prev) => !prev)}
              />

              {showActionMenu && (
                <div className="action-menu" ref={actionMenuRef}>
                  <div className="action-item">
                    <strong>Shared by:</strong>
                    <p>{number}</p>
                  </div>

                  <div className="action-inner-container">
                    <div
                      className="action-item flex"
                      onClick={() => {
                        if (!currentImage) return;
                        setFolderSelection(currentImage.folderIds || []);
                        setInitialPopupFolders(currentImage.folderIds || []);
                        setShowAddToFolderPopup(true);
                        setShowActionMenu(false);
                      }}
                    >
                      <Image src={plusVector} width={19} height={15} />
                      <span>Add to Folder</span>
                    </div>
                    {currentImage?.type !== "video" && (
                      <div
                        className="action-item flex"
                        onClick={() => {
                          const current = popupImages[selectedIndex];
                          handleDownloadImage(current);
                        }}
                      >
                        <Image src={downloadVector} width={19} height={15} />
                        <span>Download</span>
                      </div>
                    )}

                    <div
                      onClick={() => {
                        const current = popupImages[selectedIndex];
                        if (!current) return;
                        handleImageShare(current?.originalUrl, current?._id);
                        setShowActionMenu(false);
                      }}
                      className="action-item flex gallery-share-icon"
                    >
                      <Image src={shareVector} width={19} height={15} />
                      <span>Share</span>
                    </div>
                    {String(rawPhoneNumber) === String(localPhoneNumber) && (
                      <div
                        className="action-item flex"
                        onClick={async () => {
                          const currentImage = popupImages[selectedIndex];
                          if (!currentImage?._id) return;

                          if (
                            !window.confirm(
                              "Are you sure you want to delete this image?",
                            )
                          )
                            return;

                          try {
                            const res = await fetchWithError(
                              `${MEDIA_WORKER_URL}/delete-image/${currentImage._id}`,
                              {
                                method: "DELETE",
                              },
                            );

                            if (!res.ok) {
                              const err = await res.text();
                              throw new Error(err);
                            }

                            const remaining = popupImages.length - 1;

                            setAllThumbnails((prev) =>
                              prev.filter(
                                (img) => img._id !== currentImage._id,
                              ),
                            );

                            if (remaining <= 0) {
                              setSelectedIndex(null);
                            } else if (selectedIndex >= remaining) {
                              setSelectedIndex(remaining - 1);
                            }

                            setShowActionMenu(false);
                          } catch (err) {
                            console.error("Delete failed:", err);
                            alert("Failed to delete image");
                          }
                        }}
                      >
                        <Image src={deleteVector} width={19} height={15} />
                        <span>Delete</span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
        renderFooter={(currentImage, index) => {
          const imageId = currentImage?._id;
          const isLiked = likedImages[imageId];
          // && currentImage?.orderById === customerId
          return (
            <div className="imagepopup-footer">
              <div className="imagepopup-footer-left">
                <div>
                  <Image
                    src={isLiked ? like : unLike}
                    alt="Like"
                    width={30}
                    height={32}
                    style={{ filter: "none", cursor: "pointer" }}
                    onClick={() => handleLikeToggle(imageId)}
                  />
                </div>

                <div>
                  <Image
                    src={whiteShareIcon}
                    alt="Share"
                    width={30}
                    height={32}
                    style={{ filter: "none", cursor: "pointer" }}
                    onClick={() => {
                      if (!currentImage) return;
                      handleImageShare(
                        currentImage?.originalUrl,
                        currentImage?._id,
                      );
                    }}
                  />
                </div>
              </div>

              {currentImage?.inclusionType && (
                <div style={{ color: "#fff" }} className="image-inclusion-type">
                  {currentImage.inclusionType}
                </div>
              )}

              {localUserId === customerId && !isPrivateFolder && (
                <div>
                  <button
                    className="add-locker-btn"
                    onClick={() => {
                      if (!privateLocker) {
                        setPendingLockerImage(currentImage);
                        setShowLockerPopup(true);
                        return;
                      }

                      handleAddToLocker(currentImage);
                    }}
                    disabled={isAddingToLocker}
                  >
                    <span className="add-locker-icon">
                      <img src={Lock.src} alt="" />
                    </span>
                    <span>
                      {isAddingToLocker ? "Adding..." : "Add To Locker"}
                    </span>
                  </button>
                </div>
              )}
            </div>
          );
        }}
      />
      )}

      {showExitPopup && (
        <div className="popup-overlay">
          <div className="popup-card">
            <span className="close-btn" onClick={closeExitPopup}>
              &times;
            </span>

            <div className="image-container">
              <Image
                src={imageBox}
                alt="Event Box Illustration"
                className="popup-img"
              />
            </div>

            <div className="content">
              <h2 className="title">Don't let any guest miss out!</h2>

              <p className="description">
                Forget manual sharing! Give every guest instant access to relive
                all the event's best moments.
              </p>
            </div>

            <div className="share-btn-container">
              <button
                className="share-btn"
                onClick={() => handleShareicon(mainFolderId, shortCode)}
              >
                <span>
                  <Image src={share} alt="share" height={15} width={16} />
                </span>
                <span> Share Event Capsule</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {showGuestModal && (
        <div className="guest-modal-overlay">
          <div className="guest-modal-container">
            <div>
              {/* Header Section */}
              <div className="modal-header">
                <div>
                  <button
                    onClick={() => setShowGuestModal(false)}
                    className="back-button"
                  >
                    <Image
                      src={ArrowImg}
                      alt="Back"
                      width={24}
                      height={24}
                      className="login-back-icon"
                    />
                  </button>
                </div>
                <div className="modal-title">Guests Joined</div>
              </div>

              {/* List Section */}
              <div className="list-container">
                <div className="list-content">
                  {guestData.map((guest) => {
                    const hasAvatar =
                      guest?.avatar && guest?.avatar?.trim() !== "";

                    return (
                      <div key={guest._id} className="guest-row">
                        {/* Avatar Section */}
                        {hasAvatar ? (
                          <img
                            src={guest.avatar}
                            alt="avatar"
                            className="avatar-img"
                          />
                        ) : (
                          <div
                            className="avatar-fallback"
                            style={{ backgroundColor: getColor(guest._id) }}
                          >
                            {getInitial(guest)}
                          </div>
                        )}

                        {/* Info */}
                        <div className="guest-info">
                          <span>
                            {guest.name ||
                              guest.firstName ||
                              formatPhoneNumber(guest?.phone)}
                          </span>
                          <hr className="divider" />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Footer Section */}
            <div className="footer-container">
              <div className="modal-footer">
                <div className="total-badge">
                  {guestData?.length} Total Joined
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {showFloatingBtn &&
        !showGuestModal &&
        !showExitPopup &&
        selectedIndex == null &&
        !showAddToFolderPopup &&
        !showCameraPopup &&
        !showCreateFolderPopup &&
        !isLoginOpen &&
        isLogin &&
        !showLockerPopup && (
          <div
            style={{
              position: "fixed",
              left: "50%",
              bottom: "45px",
              transform: "translateX(-50%)",
              zIndex: 11111111,
            }}
          >
            <button
              className="share-capsule-btn2"
              onClick={() => handleShareicon(mainFolderId, shortCode)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "6px",
              }}
            >
              <Image src={whiteShareIcon} alt="share" height={13} width={14} />
              <span>Share Event Capsule</span>
            </button>
          </div>
        )}

      {snackbar.show && (
        <div className="custom-snackbar">
          <span>
            <IoIosCloudDone color="green" size={30} />
          </span>
          {snackbar.message}
        </div>
      )}

      {showLockerPopup && (
        <LockerPopup
          onClose={() => {
            setShowLockerPopup(false);
            setPendingLockerImage(null);
          }}
          onMoveToLocker={async () => {
            try {
              setShowLockerPopup(false);

              if (pendingLockerImage) {
                await handleAddToLocker(pendingLockerImage);
              }

              setPendingLockerImage(null);
            } catch (err) {
              console.error(err);
            }
          }}
        />
      )}

      <LoginModal
        isOpen={isLoginOpen && !isLogin}
        onClose={() => setIsLoginOpen(false)}
        fromCapsule={true}
        template="guest_login_2"
        link={currentUrl}
      />
    </div>
  );
};

export default ThumbnailGallery;
