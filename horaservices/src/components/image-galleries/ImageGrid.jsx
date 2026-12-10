// import React from "react";
// import EventwallGalleryItem, {
//   EventwallGalleryItemWonderland,
// } from "@/components/wonderland/event-wall/EventwallGalleryItem";
// import LikeFill from "../../assets/LikedFill.svg";
// import Image from "next/image";

// const ImageGrid = ({
//   data,
//   loading,
//   isEventWall,
//   handleSelectImage,
//   handleImageClick,
//   isEditing,
//   isSearchMode,
//   activeSubFolderId,
//   isActualMyPhotos,
//   selectedImages,
//   setSelectedImages = ()=>{},
// }) => {
//   function getBlockType(index) {
//     const pos = index % 6;

//     if (pos === 0 || pos === 1 || pos === 2) return "small";
//     if (pos === 3) return "big";
//     if (pos === 4) return "small-right-top";
//     if (pos === 5) return "small-right-bottom";
//   }

//   return (
//     <>
//       {!loading && data.length > 0 && (
//         <div className="event-image-grid">
//           {data?.map((thumbnail, indexOnPage) => {
//             const type = getBlockType(indexOnPage);
//             const hasAnyLike = isEventWall
//               ? parseInt(thumbnail?.likeCounts) > 0
//               : thumbnail?.likedBy?.length > 0;
//             return (
//               <div
//                 key={thumbnail.stableKey || indexOnPage}
//                 className={`grid-item ${type}`}
//                 style={{
//                   cursor: "pointer",
//                   position: "relative",
//                   backgroundColor: "transparent",
//                   display: "grid",
//                 }}
//                 onClick={() => {
//                   if (isEditing) {
//                     handleSelectImage(thumbnail._id);
//                   } else {
//                     handleImageClick(indexOnPage);
//                   }
//                 }}
//               >
//                 <div className="image-wrapper" style={{ position: "relative" }}>
//                   {!isEditing && hasAnyLike && (
//                     <div
//                       style={{
//                         position: "absolute",
//                         top: "5px",
//                         left: "8px",
//                         zIndex: 10,
//                       }}
//                     >
//                       <Image
//                         src={LikeFill}
//                         alt="liked"
//                         width={16}
//                         height={16}
//                       />
//                     </div>
//                   )}

//                   {isEditing &&
//                     !isSearchMode &&
//                     activeSubFolderId &&
//                     !isActualMyPhotos && (
//                       <input
//                         type="checkbox"
//                         className="image-checkbox"
//                         checked={selectedImages.includes(thumbnail._id)}
//                         onChange={(e) => {
//                           if (e.target.checked) {
//                             setSelectedImages((prev) => [
//                               ...prev,
//                               thumbnail._id,
//                             ]);
//                           } else {
//                             setSelectedImages((prev) =>
//                               prev.filter((id) => id !== thumbnail._id),
//                             );
//                           }
//                         }}
//                         onClick={(e) => e.stopPropagation()}
//                       />
//                     )}

//                   {/* <EventwallGalleryItem
//                             thumbnail={thumbnail}
//                             isVideo={thumbnail.type === "video"}
//                             indexOnPage={indexOnPage}
    
//                             isLoading={thumbnail.isTemp && thumbnail.uploading}
//                             id={thumbnail._id}
//                             imageUrl={
//                               thumbnail.type === "image"
//                                 ? thumbnail.thumbnailImageUrl ||
//                                   thumbnail.originalUrl
//                                 : null
//                             }
//                             previewSrc={
//                               thumbnail.type === "video"
//                                 ? thumbnail.videoClipUrl
//                                 : null
//                             }
//                             fullVideoSrc={
//                               thumbnail.type === "video"
//                                 ? thumbnail.originalUrl
//                                 : null
//                             }
//                           /> */}
//                   <EventwallGalleryItemWonderland
//                     isVideo={thumbnail.type === "video"}
//                     thumbnail={thumbnail}
//                     indexOnPage={indexOnPage}
//                     isEventWall={isEventWall}
//                   />
//                 </div>
//               </div>
//             );
//           })}
//         </div>
//       )}
//     </>
//   );
// };

// export default ImageGrid;


"use client";

import React, { useState, useEffect, useRef } from "react";

import {
  EventwallGalleryItemWonderland,
} from "@/components/wonderland/event-wall/EventwallGalleryItem";

import LikeFill from "../../assets/LikedFill.svg";
import Image from "next/image";

const GROUP_SIZE = 6;
const BUFFER_GROUPS = 2;

const ImageGrid = ({
  data,
  loading,
  isEventWall,
  handleSelectImage,
  handleImageClick,
  isEditing,
  isSearchMode,
  activeSubFolderId,
  isActualMyPhotos,
  selectedImages,
  setSelectedImages = () => { },
}) => {
  const scrollRef = useRef(null);
  const groupRefs = useRef({});
  const activeGroupsRef = useRef(new Set());
  const [visibleGroups, setVisibleGroups] = useState(new Set());

  const totalGroups = Math.ceil(data.length / GROUP_SIZE);

  const getBlockType = (index) => {
    const pos = index % 6;

    if (pos <= 2) return "small";
    if (pos === 3) return "big";
    if (pos === 4) return "small-right-top";
    return "small-right-bottom";
  };


  useEffect(() => {
    if (!data.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const index = Number(entry.target.dataset.group);

          if (entry.isIntersecting) {
            activeGroupsRef.current.add(index);
          } else {
            activeGroupsRef.current.delete(index);
          }
        });

        const next = new Set();

        activeGroupsRef.current.forEach((index) => {
          for (
            let i = Math.max(0, index - BUFFER_GROUPS);
            i <= Math.min(totalGroups - 1, index + BUFFER_GROUPS);
            i++
          ) {
            next.add(i);
          }
        });

        setVisibleGroups(next);
      },
      {
        root: null,
        rootMargin: "600px 0px",
        threshold: 0,
      }
    );

    Object.values(groupRefs.current).forEach((element) => {
      if (element) observer.observe(element);
    });

    return () => {
      observer.disconnect();
      activeGroupsRef.current.clear();
    };
  }, [data.length, totalGroups]);



  if (loading || !data.length) return null;

  return (
    <div
      ref={scrollRef}
      style={{
        height: "100%",
        overflowY: "auto",
        width: "100%",
      }}
    >
      <div className="event-virtual-grid">
        {Array.from({ length: totalGroups }).map((_, groupIndex) => {
          const startIndex = groupIndex * GROUP_SIZE;
          const groupItems = data.slice(
            startIndex,
            startIndex + GROUP_SIZE
          );

          const isVisible = visibleGroups.has(groupIndex);

          return (
            <div
              key={groupIndex}
              data-group={groupIndex}
              ref={(element) => {
                groupRefs.current[groupIndex] = element;
              }}
              className="event-virtual-group"
            >
              {isVisible ? (
                <div className="event-image-grid">
                  {groupItems.map((thumbnail, localIndex) => {
                    const indexOnPage = startIndex + localIndex;
                    const type = getBlockType(indexOnPage);

                    const hasAnyLike = isEventWall
                      ? parseInt(thumbnail?.likeCounts) > 0
                      : thumbnail?.likedBy?.length > 0;

                    return (
                      <div
                        key={
                          thumbnail.stableKey ||
                          thumbnail._id ||
                          indexOnPage
                        }
                        className={`grid-item ${type}`}
                        style={{
                          cursor: "pointer",
                          position: "relative",
                          backgroundColor: "transparent",
                          display: "grid",
                        }}
                        onClick={() => {
                          if (isEditing) {
                            handleSelectImage(thumbnail._id);
                          } else {
                            handleImageClick(indexOnPage);
                          }
                        }}
                      >
                        <div
                          className="image-wrapper"
                          style={{ position: "relative" }}
                        >
                          {!isEditing && hasAnyLike && (
                            <div
                              style={{
                                position: "absolute",
                                top: "5px",
                                left: "8px",
                                zIndex: 10,
                              }}
                            >
                              <Image
                                src={LikeFill}
                                alt="liked"
                                width={16}
                                height={16}
                              />
                            </div>
                          )}

                          {isEditing &&
                            !isSearchMode &&
                            activeSubFolderId &&
                            !isActualMyPhotos && (
                              <input
                                type="checkbox"
                                className="image-checkbox"
                                checked={selectedImages.includes(
                                  thumbnail._id
                                )}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setSelectedImages((prev) => [
                                      ...prev,
                                      thumbnail._id,
                                    ]);
                                  } else {
                                    setSelectedImages((prev) =>
                                      prev.filter(
                                        (id) => id !== thumbnail._id
                                      )
                                    );
                                  }
                                }}
                                onClick={(e) => e.stopPropagation()}
                              />
                            )}

                          <EventwallGalleryItemWonderland
                            isVideo={thumbnail.type === "video"}
                            thumbnail={thumbnail}
                            indexOnPage={indexOnPage}
                            isEventWall={isEventWall}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="event-virtual-placeholder" />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default ImageGrid;
