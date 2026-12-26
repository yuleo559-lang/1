using System.Collections.Generic;
using ExtractionZero.SaveSystem;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;

namespace ExtractionZero.UI
{
    /// <summary>
    /// Drag-and-drop HUD editor: move every touch button, change scale/opacity, save or reset.
    /// </summary>
    public sealed class CustomHudLayoutManager : MonoBehaviour
    {
        [SerializeField] RectTransform canvasRoot;
        [SerializeField] GameObject editorRoot;
        [SerializeField] Slider scaleSlider;
        [SerializeField] Slider opacitySlider;
        [SerializeField] Text selectedLabel;

        readonly Dictionary<string, RectTransform> _buttons = new Dictionary<string, RectTransform>();
        string _selectedId;
        bool _editing;

        public bool IsEditing => _editing;

        public void Bind(RectTransform root, GameObject editor, Slider scale, Slider opacity, Text label)
        {
            canvasRoot = root;
            editorRoot = editor;
            scaleSlider = scale;
            opacitySlider = opacity;
            selectedLabel = label;
            if (scaleSlider != null)
            {
                scaleSlider.minValue = 0.6f;
                scaleSlider.maxValue = 1.8f;
                scaleSlider.onValueChanged.AddListener(OnScale);
            }
            if (opacitySlider != null)
            {
                opacitySlider.minValue = 0.25f;
                opacitySlider.maxValue = 1f;
                opacitySlider.onValueChanged.AddListener(OnOpacity);
            }
        }

        public void RegisterButton(string id, RectTransform rect)
        {
            _buttons[id] = rect;
            Apply(id);
            var drag = rect.GetComponent<HudButtonDragHandle>();
            if (drag == null) drag = rect.gameObject.AddComponent<HudButtonDragHandle>();
            drag.Configure(this, id);
        }

        public void OpenEditor()
        {
            _editing = true;
            if (editorRoot != null) editorRoot.SetActive(true);
            ApplyAll();
        }

        public void CloseEditor()
        {
            _editing = false;
            if (editorRoot != null) editorRoot.SetActive(false);
            Save();
        }

        public void Save()
        {
            LocalSaveManager.Instance?.SaveSettings(ControlSettingsData.Current);
        }

        public void ResetDefault()
        {
            if (ControlSettingsData.Current == null) ControlSettingsData.SetCurrent(ControlSettingsData.CreateDefault());
            ControlSettingsData.Current.hudLayout = ControlSettingsData.CreateDefaultLayout();
            ApplyAll();
            Save();
        }

        public void Select(string id)
        {
            _selectedId = id;
            HudButtonLayout layout = ControlSettingsData.Current?.FindButton(id);
            if (layout == null) return;
            if (scaleSlider != null) scaleSlider.SetValueWithoutNotify(layout.scale);
            if (opacitySlider != null) opacitySlider.SetValueWithoutNotify(layout.opacity);
            if (selectedLabel != null) selectedLabel.text = "已选择：" + id;
        }

        public void DragTo(string id, Vector2 screenPos)
        {
            if (!_editing || canvasRoot == null) return;
            HudButtonLayout layout = ControlSettingsData.Current?.FindButton(id);
            if (layout == null) return;
            RectTransformUtility.ScreenPointToLocalPointInRectangle(canvasRoot, screenPos, null, out Vector2 local);
            Rect rect = canvasRoot.rect;
            layout.x = Mathf.Clamp01((local.x - rect.xMin) / rect.width);
            layout.y = Mathf.Clamp01((local.y - rect.yMin) / rect.height);
            Apply(id);
        }

        public void ApplyAll()
        {
            foreach (var pair in _buttons)
            {
                Apply(pair.Key);
            }
        }

        void Apply(string id)
        {
            if (!_buttons.TryGetValue(id, out RectTransform rect) || canvasRoot == null) return;
            HudButtonLayout layout = ControlSettingsData.Current?.FindButton(id);
            if (layout == null) return;
            rect.anchorMin = new Vector2(layout.x, layout.y);
            rect.anchorMax = new Vector2(layout.x, layout.y);
            rect.anchoredPosition = Vector2.zero;
            rect.localScale = Vector3.one * layout.scale;
            var group = rect.GetComponent<CanvasGroup>();
            if (group == null) group = rect.gameObject.AddComponent<CanvasGroup>();
            group.alpha = layout.opacity;
            group.blocksRaycasts = true;
        }

        void OnScale(float value)
        {
            HudButtonLayout layout = ControlSettingsData.Current?.FindButton(_selectedId);
            if (layout == null) return;
            layout.scale = value;
            Apply(_selectedId);
        }

        void OnOpacity(float value)
        {
            HudButtonLayout layout = ControlSettingsData.Current?.FindButton(_selectedId);
            if (layout == null) return;
            layout.opacity = value;
            Apply(_selectedId);
        }
    }

    public sealed class HudButtonDragHandle : MonoBehaviour, IPointerDownHandler, IDragHandler
    {
        CustomHudLayoutManager _manager;
        string _id;

        public void Configure(CustomHudLayoutManager manager, string id)
        {
            _manager = manager;
            _id = id;
        }

        public void OnPointerDown(PointerEventData eventData)
        {
            if (_manager != null && _manager.IsEditing) _manager.Select(_id);
        }

        public void OnDrag(PointerEventData eventData)
        {
            if (_manager != null && _manager.IsEditing) _manager.DragTo(_id, eventData.position);
        }
    }
}
