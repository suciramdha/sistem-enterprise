
import { NavLink } from 'react-router-dom';

const USERS = [1, 2, 3, 4, 5];

export default function Navbar({ userId, onUserChange }) {
    return (
        <header className="shop-header">
            <nav className="shop-navbar">
                <NavLink to="/" className="shop-brand">
                    <span className="brand-icon">S</span>
                    <span>
                        Shop<span className="brand-highlight">In</span>
                    </span>
                </NavLink>

                <div className="shop-menu">
                    <NavLink to="/" end>
                        Beranda
                    </NavLink>

                    <NavLink to="/cart" className="cart-link">
                        <span aria-hidden="true">🛒</span>
                        Keranjang
                    </NavLink>
                </div>

                <div className="shop-user">
                    <span className="user-avatar" aria-hidden="true">
                        👤
                    </span>

                    <label htmlFor="user-select">User</label>

                    <select
                        id="user-select"
                        value={userId}
                        onChange={(event) =>
                            onUserChange(Number(event.target.value))
                        }
                    >
                        {USERS.map((id) => (
                            <option key={id} value={id}>
                                {id}
                            </option>
                        ))}
                    </select>
                </div>
            </nav>
        </header>
    );
}
