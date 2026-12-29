import LazyVideo from "../../common/LazyVideo";
import EventLazyImage from "../../common/EventLazyImage";
import "../../common/EventLazyImage.css";
import CircularLoader from "@/components/Gallery/CircularLoader";

const EventwallGalleryItem = ({
  isVideo,
  indexOnPage,
  fullVideoSrc,
  isEventWall = false,
  progress = null,
  postType = null,
  id,
  imageUrl,
  previewSrc,
  isLoading,
  duration
}) => {
  return (
    <div style={{ position: "relative", width: "100%", height: "100%" }}>
      {isLoading && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/30 backdrop-blur-[1px]">
          <CircularLoader />
        </div>
      )}
      {isVideo ? (
        <LazyVideo
          previewSrc={previewSrc}
          fullVideoSrc={fullVideoSrc}
          isEventWall={isEventWall}
          progress={progress}
          duration={duration}
        />
      ) : (
        <EventLazyImage
          key={id}
          src={imageUrl}
          alt={`Event Image ${indexOnPage + 1}`}
          progress={progress}
          wrapperClassName={`event-masonry-item`}
          postType={postType}
        />
      )}
    </div>
  );
};

export default EventwallGalleryItem;

export const EventwallGalleryItemWonderland = ({
  isVideo,
  thumbnail,
  indexOnPage,
  isEventWall = true,
}) => {
  let isLoading = false;
  if (isEventWall) {
    isLoading = !thumbnail?.postWebpUrl && thumbnail.status !== "done";
  } else {
    isLoading = thumbnail.isTemp && thumbnail.uploading;
  }

  let imageUrl = null;
  let previewSrc = null;
  let fullVideoSrc = null;
  
  if (isEventWall) {
    imageUrl = isLoading ? thumbnail.localPreview : thumbnail.postWebpUrl;
    previewSrc = isLoading ? thumbnail.localPreview : thumbnail.postWebpUrl;
    fullVideoSrc = thumbnail?.postUrl;
  } else if (!isEventWall) {
    imageUrl =
      thumbnail.type === "image"
      ? thumbnail?.thumbnailImageUrl600 || thumbnail?.thumbnailImageUrl || thumbnail?.originalUrl || thumbnail?.postWebpUrl
        : null;
    previewSrc = thumbnail.type === "video" ? thumbnail.videoClipUrl || thumbnail?.postWebpUrl : null;
    fullVideoSrc = thumbnail.type === "video" ? thumbnail.originalUrl || thumbnail?.postUrl : null;
  }
  
  return (
    <div style={{ position: "relative", width: "100%", height: "100%" }}>
      {isLoading && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/30 backdrop-blur-[1px]">
          <CircularLoader />
        </div>
      )}
      {isVideo ? (
        <LazyVideo
          previewSrc={previewSrc}
          fullVideoSrc={fullVideoSrc}
          isEventWall={isEventWall}
          progress={thumbnail.progress || null}
          duration={thumbnail.duration}
        />
      ) : (
        <EventLazyImage
          key={thumbnail?._id}
          src={imageUrl}
          alt={`Event Image ${indexOnPage + 1}`}
          progress={thumbnail.progress || null}
          wrapperClassName={`event-masonry-item`}
          postType={thumbnail.postType || null}
        />
      )}
    </div>
  );
};
