import { useState, useRef, useId } from 'react';
import { useLanguage } from '../../context/LanguageContext';

const MAX_ATTACHMENT_BYTES = 1 * 1024 * 1024; // 1 MB raw file limit to fit safely within browser storage
const MAX_DATA_URL_LENGTH = 1500000; // ~1.5M chars cap after Base64 encoding

export function ComplaintForm({ category, onSubmit, onCancel, onChangeCategory }) {
  const { td } = useLanguage();
  const baseId = useId();
  const subjectId = `${baseId}-subject`;
  const locationId = `${baseId}-location`;
  const dateId = `${baseId}-date`;
  const descriptionId = `${baseId}-description`;
  const attachmentId = `${baseId}-attachment`;

  const [formData, setFormData] = useState({
    subject: '',
    description: '',
    location: '',
    date: new Date().toISOString().split('T')[0],
    priority: 'Medium',
    attachmentName: '',
    attachmentUrl: null
  });

  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [filePreview, setFilePreview] = useState(null);
  const [isReadingFile, setIsReadingFile] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fileInputRef = useRef(null);
  const subjectRef = useRef(null);
  const locationRef = useRef(null);
  const dateRef = useRef(null);
  const descriptionRef = useRef(null);

  const clearAttachment = () => {
    setFilePreview(null);
    setFormData((p) => ({ ...p, attachmentName: '', attachmentUrl: null }));
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const validate = () => {
    const errs = {};
    if (!formData.subject.trim()) {
      errs.subject = 'Subject is required';
    } else if (formData.subject.trim().length < 5) {
      errs.subject = 'Subject must be at least 5 characters';
    }

    if (!formData.description.trim()) {
      errs.description = 'Description is required';
    } else if (formData.description.trim().length < 10) {
      errs.description = 'Description must be at least 10 characters';
    }

    if (!formData.location.trim()) {
      errs.location = 'Specific location is required';
    }

    if (!formData.date) {
      errs.date = 'Date of occurrence is required';
    }

    return errs;
  };

  const focusFirstInvalidField = (validationErrors) => {
    if (validationErrors.subject && subjectRef.current) {
      subjectRef.current.focus();
    } else if (validationErrors.location && locationRef.current) {
      locationRef.current.focus();
    } else if (validationErrors.date && dateRef.current) {
      dateRef.current.focus();
    } else if (validationErrors.description && descriptionRef.current) {
      descriptionRef.current.focus();
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
    if (submitError) {
      setSubmitError('');
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSubmitError('');

    if (file.size > MAX_ATTACHMENT_BYTES) {
      clearAttachment();
      setErrors((prev) => ({
        ...prev,
        attachment: 'File size must be under 1 MB so it can be saved reliably.'
      }));
      return;
    }

    setErrors((prev) => ({ ...prev, attachment: '' }));

    if (file.type.startsWith('image/')) {
      setIsReadingFile(true);
      const reader = new FileReader();
      reader.onload = (ev) => {
        const result = ev.target?.result;
        setIsReadingFile(false);
        if (typeof result !== 'string' || result.length > MAX_DATA_URL_LENGTH) {
          clearAttachment();
          setErrors((prev) => ({
            ...prev,
            attachment: 'Encoded image is too large for browser storage. Please choose a smaller image.'
          }));
          return;
        }
        setFormData((prev) => ({ ...prev, attachmentName: file.name }));
        setFilePreview(result);
      };
      reader.onerror = () => {
        setIsReadingFile(false);
        clearAttachment();
        setErrors((prev) => ({
          ...prev,
          attachment: 'Unable to read the selected file. Please try another file.'
        }));
      };
      reader.readAsDataURL(file);
    } else {
      setFormData((prev) => ({ ...prev, attachmentName: file.name }));
      setFilePreview('DOC_ATTACHMENT');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');

    if (isReadingFile) {
      setErrors((prev) => ({
        ...prev,
        attachment: 'Please wait for the attachment to finish loading.'
      }));
      return;
    }

    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      focusFirstInvalidField(validationErrors);
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await Promise.resolve(
        onSubmit({
          ...formData,
          categoryId: category.id,
          categoryName: category.name,
          categoryIcon: category.icon,
          categoryColor: category.color,
          attachmentUrl: filePreview
        })
      );

      if (result && result.ok === false) {
        setSubmitError(result.error || 'Could not register complaint. Please try again.');
      }
    } catch {
      setSubmitError('An unexpected error occurred while saving your complaint.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="complaint-form-wrapper">
      {/* Category banner */}
      <div className={`form-header-badge complaint-category-border--${category.id}`}>
        <div className="form-header-left">
          <span className="form-header-icon" aria-hidden="true">{category.icon}</span>
          <div>
            <h3 className="form-header-name">{td(category.name)} {td('Grievance')}</h3>
            <p className="form-header-sub">{td(category.description)}</p>
          </div>
        </div>
        {onChangeCategory && (
          <button type="button" className="switch-category-btn" onClick={onChangeCategory}>
            {td('Switch Category')}
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} noValidate>
        {/* Subject */}
        <div className="form-group">
          <label htmlFor={subjectId} className="form-label">
            {td('Subject / Issue Summary')} <span aria-hidden="true">*</span>
          </label>
          <input
            ref={subjectRef}
            id={subjectId}
            name="subject"
            type="text"
            required
            aria-invalid={Boolean(errors.subject)}
            aria-describedby={errors.subject ? `${subjectId}-err` : undefined}
            className={`form-input ${errors.subject ? 'form-input--error' : ''}`}
            placeholder={td('e.g. Broken water tap in washroom, Wi-Fi speed issue')}
            value={formData.subject}
            onChange={handleChange}
          />
          {errors.subject && (
            <span id={`${subjectId}-err`} className="form-error" role="alert">
              {td(errors.subject)}
            </span>
          )}
        </div>

        {/* Location & Date */}
        <div className="form-row">
          <div className="form-group">
            <label htmlFor={locationId} className="form-label">
              {td('Specific Location / Venue')} <span aria-hidden="true">*</span>
            </label>
            <input
              ref={locationRef}
              id={locationId}
              name="location"
              type="text"
              required
              aria-invalid={Boolean(errors.location)}
              aria-describedby={errors.location ? `${locationId}-err` : undefined}
              className={`form-input ${errors.location ? 'form-input--error' : ''}`}
              placeholder={td('e.g. Block B Room 304')}
              value={formData.location}
              onChange={handleChange}
            />
            {errors.location && (
              <span id={`${locationId}-err`} className="form-error" role="alert">
                {td(errors.location)}
              </span>
            )}

            {category.suggestedLocations && (
              <div className="quick-locations">
                {category.suggestedLocations.map((loc) => (
                  <button
                    key={loc}
                    type="button"
                    className="location-chip"
                    onClick={() => {
                      setFormData((p) => ({ ...p, location: loc }));
                      if (errors.location) setErrors((prev) => ({ ...prev, location: '' }));
                    }}
                  >
                    {td(loc)}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="form-group">
            <label htmlFor={dateId} className="form-label">
              {td('Date of Occurrence')} <span aria-hidden="true">*</span>
            </label>
            <input
              ref={dateRef}
              id={dateId}
              name="date"
              type="date"
              required
              aria-invalid={Boolean(errors.date)}
              aria-describedby={errors.date ? `${dateId}-err` : undefined}
              className={`form-input ${errors.date ? 'form-input--error' : ''}`}
              value={formData.date}
              onChange={handleChange}
            />
            {errors.date && (
              <span id={`${dateId}-err`} className="form-error" role="alert">
                {td(errors.date)}
              </span>
            )}

            {/* Priority */}
            <fieldset className="priority-level-group priority-fieldset">
              <legend className="form-label priority-level-label">{td('Priority Level')}</legend>
              <div className="priority-options">
                {['Low', 'Medium', 'High', 'Urgent'].map((lvl) => (
                  <label
                    key={lvl}
                    className={`priority-pill ${formData.priority === lvl ? 'priority-pill--active' : ''}`}
                  >
                    <input
                      type="radio"
                      name="priority"
                      value={lvl}
                      checked={formData.priority === lvl}
                      onChange={handleChange}
                      className="visually-hidden"
                    />
                    {td(lvl)}
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
        </div>

        {/* Description */}
        <div className="form-group">
          <div className="form-label-row">
            <label htmlFor={descriptionId} className="form-label">
              {td('Detailed Description')} <span aria-hidden="true">*</span>
            </label>
            <span className="form-character-count">
              {formData.description.length} {td('chars')}
            </span>
          </div>
          <textarea
            ref={descriptionRef}
            id={descriptionId}
            name="description"
            rows="4"
            required
            aria-invalid={Boolean(errors.description)}
            aria-describedby={errors.description ? `${descriptionId}-err` : undefined}
            className={`form-textarea ${errors.description ? 'form-input--error' : ''}`}
            placeholder={td('Describe what happened, when it started, and the impact...')}
            value={formData.description}
            onChange={handleChange}
          />
          {errors.description && (
            <span id={`${descriptionId}-err`} className="form-error" role="alert">
              {td(errors.description)}
            </span>
          )}
        </div>

        {/* Supporting Image / Document */}
        <div className="form-group">
          <label htmlFor={attachmentId} className="form-label">
            {td('Supporting Photograph / Document')}{' '}
            <span className="form-optional-label">({td('Optional')})</span>
          </label>
          <input
            ref={fileInputRef}
            id={attachmentId}
            type="file"
            accept="image/*,.pdf"
            className="visually-hidden"
            onChange={handleFileChange}
            aria-describedby={errors.attachment ? `${attachmentId}-err` : undefined}
          />
          {!filePreview ? (
            <button
              type="button"
              className="upload-dropzone upload-dropzone--btn"
              onClick={() => fileInputRef.current && fileInputRef.current.click()}
              disabled={isReadingFile}
            >
              <span className="upload-dropzone-icon" aria-hidden="true">📎</span>
              <span className="upload-dropzone-title">
                {isReadingFile ? td('Reading attachment...') : td('Click to attach photo or proof document')}
              </span>
              <span className="upload-dropzone-help">
                {td('PNG, JPG, or PDF up to 1 MB')}
              </span>
            </button>
          ) : (
            <div className="upload-preview">
              <div className="upload-preview-details">
                {filePreview.startsWith('data:image') ? (
                  <img src={filePreview} alt={`Preview of ${formData.attachmentName}`} />
                ) : (
                  <span aria-hidden="true">📄</span>
                )}
                <div>
                  <div className="upload-preview-name">{formData.attachmentName}</div>
                  <div className="upload-preview-status">
                    {filePreview === 'DOC_ATTACHMENT'
                      ? td('Document name recorded (file preview not stored in browser)')
                      : td('Attachment ready')}
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="upload-remove-btn"
                onClick={clearAttachment}
              >
                {td('Remove')}
              </button>
            </div>
          )}
          {errors.attachment && (
            <span id={`${attachmentId}-err`} className="form-error" role="alert">
              {td(errors.attachment)}
            </span>
          )}
        </div>

        {submitError && (
          <div role="alert" className="form-submit-error">
            {td(submitError)}
          </div>
        )}

        {/* Action buttons */}
        <div className="form-actions">
          <button type="button" className="btn-cancel" onClick={onCancel} disabled={isSubmitting}>
            {td('Cancel')}
          </button>
          <button type="submit" className="btn-submit" disabled={isSubmitting}>
            {isSubmitting ? td('Registering...') : td('Register Complaint')}
          </button>
        </div>
      </form>
    </div>
  );
}

export default ComplaintForm;
