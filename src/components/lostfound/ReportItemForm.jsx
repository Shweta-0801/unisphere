import { useLanguage } from "../../context/LanguageContext";

function ReportItemForm({
  formType,
  setFormType,

  formItemName,
  setFormItemName,

  formDescription,
  setFormDescription,

  formLocation,
  setFormLocation,

  formMarkerNote,
  setFormMarkerNote,

  formPhoto,
  setFormPhoto,

  formError,
  setFormError,

  fieldErrors = {},
  setFieldErrors,
  isSubmitting = false,
  fileInputRef,

  handlePhotoUpload,
  handleCreateReport,
}) {
  const { td } = useLanguage();

  const clearFieldError = (field) => {
    if (formError && setFormError) {
      setFormError("");
    }
    if (fieldErrors[field] && setFieldErrors) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleClearFields = () => {
    setFormItemName("");
    setFormDescription("");
    setFormMarkerNote("");
    setFormPhoto(null);
    if (setFormError) setFormError("");
    if (setFieldErrors) setFieldErrors({});
    if (fileInputRef?.current) {
      fileInputRef.current.value = "";
    }
  };

  return (
    <section
      className="lostfound-section lostfound-report-section"
      aria-labelledby="report-form-heading"
    >
      <div className="lostfound-card report-form-card">
        <div className="form-heading-group">
          <h2 id="report-form-heading" className="section-title">
            {td("Report an Item")}
          </h2>

          <p className="section-subtitle">
            {td(
              "Publish a lost or found report to help the campus community. Reports appear on the campus map for 3 hours."
            )}
          </p>
          <p className="required-fields-note">
            <span className="field-required" aria-hidden="true">*</span>{" "}
            {td("Indicates required fields.")}
          </p>
        </div>

        {/* SUMMARY ERROR */}
        {formError && (
          <div className="form-error-alert" role="alert" aria-live="assertive">
            <span>{td(formError)}</span>
          </div>
        )}

        <form
          onSubmit={handleCreateReport}
          className="lostfound-form"
          noValidate
        >
          {/* REPORT TYPE */}
          <fieldset className="form-group type-fieldset">
            <legend className="form-label">
              {td("Select Report Type")}{" "}
              <span className="field-required" aria-hidden="true">*</span>
              <span className="sr-only"> ({td("required")})</span>
            </legend>

            <div className="type-toggle-selector">
              <button
                type="button"
                aria-pressed={formType === "lost"}
                className={`type-toggle-btn btn-lost ${
                  formType === "lost" ? "active" : ""
                }`}
                onClick={() => {
                  setFormType("lost");
                  clearFieldError("type");
                }}
              >
                <span className="type-radio-dot" aria-hidden="true"></span>
                <span>{td("Lost Item (I lost something)")}</span>
              </button>

              <button
                type="button"
                aria-pressed={formType === "found"}
                className={`type-toggle-btn btn-found ${
                  formType === "found" ? "active" : ""
                }`}
                onClick={() => {
                  setFormType("found");
                  clearFieldError("type");
                }}
              >
                <span className="type-radio-dot" aria-hidden="true"></span>
                <span>{td("Found Item (I found something)")}</span>
              </button>
            </div>
            {fieldErrors.type && (
              <p className="field-error-text" role="alert">
                {td(fieldErrors.type)}
              </p>
            )}
          </fieldset>

          {/* ITEM NAME */}
          <div className="form-group">
            <label className="form-label" htmlFor="itemName">
              {td("Item Name")}{" "}
              <span className="field-required" aria-hidden="true">*</span>
              <span className="sr-only"> ({td("required")})</span>
            </label>

            <input
              id="itemName"
              name="itemName"
              type="text"
              required
              aria-required="true"
              aria-invalid={Boolean(fieldErrors.itemName)}
              aria-describedby={fieldErrors.itemName ? "itemName-error" : undefined}
              className={`form-input ${fieldErrors.itemName ? "form-input-error" : ""}`}
              placeholder={td(
                "e.g. Black Leather Wallet, Casio Calculator, Blue Bottle"
              )}
              value={formItemName}
              onChange={(e) => {
                setFormItemName(e.target.value);
                clearFieldError("itemName");
              }}
            />
            {fieldErrors.itemName && (
              <p id="itemName-error" className="field-error-text" role="alert">
                {td(fieldErrors.itemName)}
              </p>
            )}
          </div>

          {/* LOCATION */}
          <div className="form-group">
            <label className="form-label" htmlFor="itemLocation">
              {td("Campus Location")}{" "}
              <span className="field-required" aria-hidden="true">*</span>
              <span className="sr-only"> ({td("required")})</span>
            </label>

            <select
              id="itemLocation"
              name="location"
              required
              aria-required="true"
              aria-invalid={Boolean(fieldErrors.location)}
              aria-describedby={fieldErrors.location ? "itemLocation-error" : undefined}
              className={`form-select ${fieldErrors.location ? "form-input-error" : ""}`}
              value={formLocation}
              onChange={(e) => {
                setFormLocation(e.target.value);
                clearFieldError("location");
              }}
            >
              <option value="Library">Library</option>
              <option value="Turing Block">Turing Block</option>
              <option value="Academic Block">Academic Block</option>
              <option value="Cafeteria">Cafeteria</option>
              <option value="Hostel">Hostel</option>
              <option value="Main Gate">Main Gate</option>
              <option value="Sports Ground">Sports Ground</option>
            </select>
            {fieldErrors.location && (
              <p id="itemLocation-error" className="field-error-text" role="alert">
                {td(fieldErrors.location)}
              </p>
            )}
          </div>

          {/* DESCRIPTION */}
          <div className="form-group">
            <label className="form-label" htmlFor="itemDesc">
              {td("Detailed Description")}{" "}
              <span className="field-required" aria-hidden="true">*</span>
              <span className="sr-only"> ({td("required")})</span>
            </label>

            <textarea
              id="itemDesc"
              name="description"
              rows="3"
              required
              aria-required="true"
              aria-invalid={Boolean(fieldErrors.description)}
              aria-describedby={fieldErrors.description ? "itemDesc-error" : undefined}
              className={`form-textarea ${fieldErrors.description ? "form-input-error" : ""}`}
              placeholder={td(
                "Provide specific details such as colour, brand, distinguishing marks, or room number..."
              )}
              value={formDescription}
              onChange={(e) => {
                setFormDescription(e.target.value);
                clearFieldError("description");
              }}
            />
            {fieldErrors.description && (
              <p id="itemDesc-error" className="field-error-text" role="alert">
                {td(fieldErrors.description)}
              </p>
            )}
          </div>

          {/* LANDMARK */}
          <div className="form-group">
            <label className="form-label" htmlFor="itemNote">
              {td("Landmark / Handover Note (Optional)")}
            </label>

            <input
              id="itemNote"
              name="markerNote"
              type="text"
              aria-describedby="itemNote-hint"
              className="form-input"
              placeholder={td("e.g. Handed to security guard at reception")}
              value={formMarkerNote}
              onChange={(e) => setFormMarkerNote(e.target.value)}
            />
            <p id="itemNote-hint" className="no-photo-hint">
              {td("Optional short landmark or drop-off detail for campus peers.")}
            </p>
          </div>

          {/* PHOTO */}
          <div className="form-group">
            <label className="form-label" htmlFor="itemPhoto">
              {td("Upload Photo (Optional)")}
            </label>

            <input
              ref={fileInputRef}
              id="itemPhoto"
              name="photo"
              type="file"
              accept="image/*"
              aria-invalid={Boolean(fieldErrors.photo)}
              aria-describedby={
                fieldErrors.photo ? "itemPhoto-error itemPhoto-hint" : "itemPhoto-hint"
              }
              className="form-file-input"
              onChange={handlePhotoUpload}
            />

            {fieldErrors.photo && (
              <p id="itemPhoto-error" className="field-error-text" role="alert">
                {td(fieldErrors.photo)}
              </p>
            )}

            {formPhoto ? (
              <div className="uploaded-preview-container">
                <img
                  src={formPhoto}
                  alt={
                    formItemName.trim()
                      ? `Preview of uploaded photo for ${formItemName.trim()}`
                      : "Preview of uploaded item photo"
                  }
                  className="uploaded-preview-img"
                />

                <button
                  type="button"
                  className="remove-photo-btn"
                  aria-label={td("Remove uploaded item photo")}
                  onClick={() => {
                    setFormPhoto(null);
                    clearFieldError("photo");
                    if (fileInputRef?.current) {
                      fileInputRef.current.value = "";
                    }
                  }}
                >
                  {td("Remove Photo")}
                </button>
              </div>
            ) : (
              <div id="itemPhoto-hint" className="no-photo-hint">
                <span>
                  {td(
                    "Optional image up to 2MB. If no photo is uploaded, a clean 'No photo provided' placeholder will be used."
                  )}
                </span>
              </div>
            )}
          </div>

          {/* BUTTONS */}
          <div className="form-actions-row">
            <button
              type="submit"
              disabled={isSubmitting}
              aria-busy={isSubmitting}
              className="unisphere-btn unisphere-btn-primary"
            >
              {isSubmitting ? td("Submitting Report...") : td("Submit Report")}
            </button>

            <button
              type="button"
              disabled={isSubmitting}
              className="unisphere-btn unisphere-btn-outline"
              onClick={handleClearFields}
            >
              {td("Clear Fields")}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}

export default ReportItemForm;
