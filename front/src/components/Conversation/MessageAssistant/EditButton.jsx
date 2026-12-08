import { Edit } from "lucide-react";
import { ACTION_BUTTON, ACTION_ICON } from "../messageActions";

export default function EditButton({ setEditMode }) {
    // Function to handle editing message
    const handleEdit = () => {
        setEditMode(true);
    };

    return (
        <button onClick={handleEdit} title="Edit message" aria-label="Edit message" className={ACTION_BUTTON}>
            <Edit
                className={ACTION_ICON}
                alt="edit_icon"
            />
        </button>
    );
}
